/**
 * Rol-definities van het platformfundament (ADR-0003).
 *
 * Dit bestand is bewust vrij van server-only imports (Prisma e.d.), zodat het
 * zowel in server- als in client-componenten gebruikt kan worden.
 */

export const ROLES = ["OWNER", "ADMIN", "FINANCE", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Eigenaar",
  ADMIN: "Beheerder",
  FINANCE: "Financieel",
  VIEWER: "Alleen-lezen",
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** VIEWER is read-only; alle andere rollen mogen schrijven. */
export function canWrite(role: Role) {
  return role !== "VIEWER";
}

/** Alleen OWNER en ADMIN mogen leden en organisatie-instellingen beheren. */
export function canManageMembers(role: Role) {
  return role === "OWNER" || role === "ADMIN";
}
