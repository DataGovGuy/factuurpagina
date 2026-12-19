import { createHmac } from "crypto";
import { prisma } from "./prisma";

/**
 * Security audit logging and failed-login throttling.
 *
 * Strict rules for this module:
 * - Never log passwords, session tokens, verification tokens, TOTP secrets or
 *   backup codes. Only event types, user ids and non-sensitive metadata.
 * - Login throttling keys are HMAC-hashes of the normalized email address, so
 *   the loginAttempt table cannot be used to enumerate user emails.
 */

export type SecurityEventType =
  | "AUTH_SIGN_UP"
  | "AUTH_SIGN_IN_SUCCESS"
  | "AUTH_SIGN_IN_FAILED"
  | "AUTH_SIGN_IN_LOCKED"
  | "AUTH_EMAIL_VERIFIED"
  | "AUTH_VERIFICATION_EMAIL_SENT"
  | "AUTH_PASSWORD_RESET_REQUESTED"
  | "AUTH_PASSWORD_RESET_COMPLETED"
  | "AUTH_PASSWORD_CHANGED"
  | "AUTH_EMAIL_CHANGE_REQUESTED"
  | "AUTH_EMAIL_CHANGED"
  | "AUTH_2FA_ENABLED"
  | "AUTH_2FA_DISABLED"
  | "AUTH_2FA_FAILED"
  | "AUTH_SESSIONS_REVOKED"
  | "AUTH_SIGN_OUT"
  | "ORG_UPDATED"
  | "ORG_MEMBER_ADDED"
  | "ORG_MEMBER_ROLE_CHANGED"
  | "ORG_MEMBER_REMOVED"
  | "ORG_INVITATION_CREATED"
  | "ORG_INVITATION_ACCEPTED"
  | "ORG_INVITATION_REVOKED"
  | "LEGAL_ENTITY_CREATED"
  | "LEGAL_ENTITY_UPDATED"
  | "LEGAL_ENTITY_DELETED"
  | "EXPENSE_PROCESSED"
  | "EXPENSE_VOIDED"
  | "EXPENSE_DELETED"
  | "DOC_UPLOADED"
  | "DOC_DELETED"
  | "OBJECTIVE_CREATED"
  | "OBJECTIVE_UPDATED"
  | "OBJECTIVE_DELETED"
  | "DECISION_CREATED"
  | "DECISION_DELETED"
  | "MEETING_CREATED"
  | "MEETING_COMPLETED"
  | "MEETING_DELETED"
  | "INTEGRATION_CONNECTED"
  | "INTEGRATION_DISCONNECTED";

export async function logSecurityEvent({
  userId,
  type,
  metadata,
  ipAddress,
}: {
  userId?: string | null;
  type: SecurityEventType;
  metadata?: Record<string, string | number | boolean | null>;
  ipAddress?: string | null;
}) {
  try {
    await prisma.securityEvent.create({
      data: {
        userId: userId ?? null,
        type,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ipAddress: ipAddress ?? null,
      },
    });
  } catch (error) {
    // Audit logging must never break the request flow; surface it in logs only.
    console.error("Security event logging mislukt", { type, error });
  }
}

const LOCAL_DEV_SECRET = "local-only-secret-with-at-least-32-characters";

/**
 * De gedeelde auth-secret voor better-auth én de HMAC-hashes in dit bestand.
 * Buiten productie mag een vaste lokale ontwikkelsecret worden gebruikt;
 * in productie is een gezette BETTER_AUTH_SECRET verplicht.
 */
export function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET ontbreekt");
  }
  return LOCAL_DEV_SECRET;
}

function hmacSecret() {
  return getAuthSecret();
}

/** One-way pseudonym for an email address, safe to store and compare. */
export function hashIdentifier(email: string) {
  return createHmac("sha256", hmacSecret())
    .update(email.trim().toLowerCase())
    .digest("hex");
}

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_LOCK_MINUTES = 15;

/** Returns the remaining lock time in seconds, or 0 when not locked. */
export async function getLoginLockSeconds(email: string): Promise<number> {
  const attempt = await prisma.loginAttempt.findUnique({
    where: { identifierHash: hashIdentifier(email) },
  });
  if (!attempt?.lockedUntil) return 0;
  const remaining = attempt.lockedUntil.getTime() - Date.now();
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / 1000);
}

/** Registers a failed login; locks the identifier after repeated failures. */
export async function registerFailedLogin(email: string): Promise<void> {
  const identifierHash = hashIdentifier(email);
  const existing = await prisma.loginAttempt.findUnique({ where: { identifierHash } });
  const now = Date.now();

  // Actieve blokkade: niet opnieuw tellen.
  if (existing?.lockedUntil && existing.lockedUntil.getTime() > now) return;

  // Verlopen blokkade: teller resetten, zodat één nieuwe fout na afloop
  // niet onmiddellijk tot een nieuwe blokkade leidt (review 2026-12-19).
  const lockExpired = Boolean(existing?.lockedUntil);
  const failedCount = lockExpired ? 1 : (existing?.failedCount ?? 0) + 1;
  const lockedUntil =
    failedCount >= LOGIN_MAX_FAILURES
      ? new Date(now + LOGIN_LOCK_MINUTES * 60 * 1000)
      : null;

  await prisma.loginAttempt.upsert({
    where: { identifierHash },
    create: { identifierHash, failedCount, lockedUntil },
    update: { failedCount, lockedUntil },
  });
}

/** Clears the failure counter after a successful login. */
export async function clearFailedLogins(email: string): Promise<void> {
  await prisma.loginAttempt
    .delete({ where: { identifierHash: hashIdentifier(email) } })
    .catch(() => undefined);
}
