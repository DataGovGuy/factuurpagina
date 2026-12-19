/**
 * Rol-definities van het platformfundament (ADR-0003).
 *
 * Dit bestand is bewust vrij van server-only imports (Prisma e.d.), zodat het
 * zowel in server- als in client-componenten gebruikt kan worden.
 */

export const ROLES = ["OWNER", "ADMIN", "FINANCE", "VIEWER", "ADVISOR"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Eigenaar",
  ADMIN: "Beheerder",
  FINANCE: "Financieel",
  VIEWER: "Alleen-lezen",
  ADVISOR: "Externe adviseur",
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/**
 * VIEWER en ADVISOR zijn read-only. ADVISOR is bedoeld voor externe
 * adviseurs (bijv. de boekhouder): expliciet beperkt conform de
 * doelarchitectuur — geen schrijfrechten en geen inzage in de ledenlijst
 * (zie app/api/organization/route.ts).
 */
export function canWrite(role: Role) {
  return role !== "VIEWER" && role !== "ADVISOR";
}

/** Alleen OWNER en ADMIN mogen leden en organisatie-instellingen beheren. */
export function canManageMembers(role: Role) {
  return role === "OWNER" || role === "ADMIN";
}
