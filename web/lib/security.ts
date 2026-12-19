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
  | "LEGAL_ENTITY_CREATED"
  | "LEGAL_ENTITY_UPDATED"
  | "LEGAL_ENTITY_DELETED"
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

function hmacSecret() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET ontbreekt");
  }
  return secret;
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
  const failedCount = (existing?.failedCount ?? 0) + 1;
  const lockedUntil =
    failedCount >= LOGIN_MAX_FAILURES
      ? new Date(Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000)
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
