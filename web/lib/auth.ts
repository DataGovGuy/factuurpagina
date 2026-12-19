import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { twoFactor } from "better-auth/plugins";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { databaseProvider, prisma } from "./prisma";
import {
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
} from "./email";
import {
  clearFailedLogins,
  getLoginLockSeconds,
  logSecurityEvent,
  registerFailedLogin,
} from "./security";
import { ensureDefaultOrganization } from "./organization";

const localSecret = "local-only-secret-with-at-least-32-characters";
if (!process.env.BETTER_AUTH_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("BETTER_AUTH_SECRET ontbreekt");
}

function requestIp(request?: Request) {
  return request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

/**
 * Blocks sign-in attempts for identifiers that are temporarily locked after
 * repeated failures. The lock is keyed by an HMAC hash of the email address.
 */
const loginLockHook = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-in/email") return;
  const email = (ctx.body as { email?: string } | undefined)?.email;
  if (!email) return;
  const lockedFor = await getLoginLockSeconds(email);
  if (lockedFor > 0) {
    await logSecurityEvent({
      type: "AUTH_SIGN_IN_LOCKED",
      ipAddress: requestIp(ctx.request),
      metadata: { lockedFor },
    });
    throw new APIError("FORBIDDEN", {
      code: "ACCOUNT_TEMPORARILY_LOCKED",
      message: "Te veel mislukte pogingen. Probeer het later opnieuw.",
    });
  }
});

/**
 * Counts failed sign-ins and clears the counter on success, and writes audit
 * events for the relevant auth endpoints. Never logs credentials or tokens.
 */
const authAuditHook = createAuthMiddleware(async (ctx) => {
  const path = ctx.path;
  const returned = (ctx.context as { returned?: unknown }).returned;
  const failed = isAPIError(returned);
  const ip = requestIp(ctx.request);

  if (path === "/sign-in/email") {
    const email = (ctx.body as { email?: string } | undefined)?.email ?? "";
    if (failed) {
      const status = (returned as { status?: string }).status;
      // Only count credential failures; verification/lock responses are separate.
      if (status === "UNAUTHORIZED") {
        await registerFailedLogin(email);
        await logSecurityEvent({
          type: "AUTH_SIGN_IN_FAILED",
          ipAddress: ip,
        });
      }
      return;
    }
    const user = (returned as { user?: { id?: string } } | undefined)?.user;
    if (user?.id) {
      await clearFailedLogins(email);
      await logSecurityEvent({
        userId: user.id,
        type: "AUTH_SIGN_IN_SUCCESS",
        ipAddress: ip,
      });
    }
    return;
  }

  if (failed) {
    if (path.startsWith("/two-factor/")) {
      await logSecurityEvent({ type: "AUTH_2FA_FAILED", ipAddress: ip });
    }
    return;
  }

  switch (path) {
    case "/sign-up/email": {
      const user = (returned as { user?: { id?: string } } | undefined)?.user;
      await logSecurityEvent({
        userId: user?.id,
        type: "AUTH_SIGN_UP",
        ipAddress: ip,
      });
      break;
    }
    case "/request-password-reset":
      await logSecurityEvent({
        type: "AUTH_PASSWORD_RESET_REQUESTED",
        ipAddress: ip,
      });
      break;
    case "/change-email":
      await logSecurityEvent({
        type: "AUTH_EMAIL_CHANGE_REQUESTED",
        ipAddress: ip,
      });
      break;
    case "/two-factor/enable":
      await logSecurityEvent({ type: "AUTH_2FA_ENABLED", ipAddress: ip });
      break;
    case "/two-factor/disable":
      await logSecurityEvent({ type: "AUTH_2FA_DISABLED", ipAddress: ip });
      break;
    case "/revoke-sessions":
    case "/revoke-other-sessions":
      await logSecurityEvent({ type: "AUTH_SESSIONS_REVOKED", ipAddress: ip });
      break;
    case "/sign-out":
      await logSecurityEvent({ type: "AUTH_SIGN_OUT", ipAddress: ip });
      break;
    default:
      break;
  }
});

export const auth = betterAuth({
  appName: "Factuurpagina",
  secret: process.env.BETTER_AUTH_SECRET || localSecret,
  baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL,
  database: prismaAdapter(prisma, { provider: databaseProvider }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // No session before the email address is verified; no auto sign-in after
    // sign-up. Duplicate sign-ups never reveal whether an account exists.
    requireEmailVerification: true,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({ to: user.email, name: user.name, url });
    },
    // Reset links are single-use and expire after 60 minutes.
    resetPasswordTokenExpiresIn: 60 * 60,
    // All existing sessions are revoked when the password is reset.
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }, request) => {
      await logSecurityEvent({
        userId: user.id,
        type: "AUTH_PASSWORD_RESET_COMPLETED",
        ipAddress: requestIp(request),
      });
      await sendPasswordChangedEmail({ to: user.email, name: user.name });
    },
  },
  emailVerification: {
    // Verification links are single-use and expire after 24 hours.
    sendOnSignUp: true,
    expiresIn: 60 * 60 * 24,
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail({ to: user.email, name: user.name, url });
    },
    afterEmailVerification: async (user, request) => {
      await logSecurityEvent({
        userId: user.id,
        type: "AUTH_EMAIL_VERIFIED",
        ipAddress: requestIp(request),
      });
      await sendWelcomeEmail({ to: user.email, name: user.name });
    },
  },
  user: {
    changeEmail: {
      // The new address must be verified before it becomes active; the
      // verification link is sent to the new address via sendVerificationEmail.
      enabled: true,
      updateEmailWithoutVerification: false,
    },
    deleteUser: { enabled: false },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    // Sensitive operations require a session younger than 1 hour or the
    // user's current password (re-authentication).
    freshAge: 60 * 60,
  },
  rateLimit: {
    // Enabled in every environment so behavior is consistent and testable.
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 300, max: 10 },
      "/sign-up/email": { window: 3600, max: 5 },
      "/request-password-reset": { window: 3600, max: 5 },
      "/send-verification-email": { window: 3600, max: 5 },
      "/two-factor/verify-totp": { window: 300, max: 10 },
      "/two-factor/verify-backup-code": { window: 300, max: 10 },
    },
  },
  plugins: [
    twoFactor({
      issuer: "Factuurpagina",
    }),
  ],
  hooks: {
    before: loginLockHook,
    after: authAuditHook,
  },
  databaseHooks: {
    user: {
      create: {
        // Nieuwe registraties krijgen direct een eigen organisatie met rol
        // OWNER (ADR-0010), zodat ze meteen kunnen werken.
        after: async (user) => {
          try {
            await ensureDefaultOrganization(user.id, { name: user.name });
          } catch (error) {
            console.error("Standaardorganisatie aanmaken mislukt", { userId: user.id, error });
          }
        },
      },
    },
  },
  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL, process.env.BETTER_AUTH_URL].filter(
    (value): value is string => Boolean(value),
  ),
});

/**
 * Returns the session user only when the email address is verified.
 * Unverified sessions (e.g. created before verification was enforced) are
 * treated as logged out everywhere server-side.
 */
export async function getCurrentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  if (!session.user.emailVerified) return null;
  return session.user;
}

/** Raw session user, including unverified accounts (for auth screens only). */
export async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
