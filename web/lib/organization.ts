import { HttpError } from "./errors";
import { prisma } from "./prisma";
import { isRole, type Role } from "./roles";

/**
 * Organisatielaag (tenant) van het Diplobots-platformfundament — server-kant.
 * Zie ADR-0003 (rollen), ADR-0009 (organisatie als tenant) en ADR-0010 (backfill).
 * Rol-constanten staan in ./roles (ook bruikbaar in client-componenten).
 */

export type { Role } from "./roles";
export { ROLES, ROLE_LABELS, isRole, canWrite, canManageMembers } from "./roles";

export type OrgContext = {
  userId: string;
  organizationId: string;
  role: Role;
  organizationName: string;
};

/**
 * Haalt de organisatiecontext van een gebruiker op.
 * Een gebruiker kan lid zijn van meerdere organisaties; de actieve organisatie
 * wordt bepaald via de `active_organization`-cookie (gezet door de switch-
 * endpoint). Zonder geldige cookie gebruiken we de oudste membership.
 */
export async function getOrgContext(userId: string, preferredOrganizationId?: string): Promise<OrgContext | null> {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { organization: true },
  });
  if (!memberships.length) return null;
  const active =
    (preferredOrganizationId
      ? memberships.find((m) => m.organizationId === preferredOrganizationId)
      : undefined) ?? memberships[0];
  return {
    userId,
    organizationId: active.organizationId,
    role: isRole(active.role) ? active.role : "VIEWER",
    organizationName: active.organization.name,
  };
}

/** Variante die een HttpError gooit als er geen organisatie is. */
export async function requireOrgContext(userId: string, preferredOrganizationId?: string): Promise<OrgContext> {
  const ctx = await getOrgContext(userId, preferredOrganizationId);
  if (!ctx) {
    throw new HttpError(403, "Je bent geen lid van een organisatie. Neem contact op met de beheerder.");
  }
  return ctx;
}

/** Gooit een HttpError als de rol niet mag schrijven. */
export function assertCanWrite(role: Role) {
  if (role === "VIEWER") {
    throw new HttpError(403, "Je rol (alleen-lezen) staat deze wijziging niet toe.");
  }
}

/** Gooit een HttpError als de rol geen leden mag beheren. */
export function assertCanManageMembers(role: Role) {
  if (role !== "OWNER" && role !== "ADMIN") {
    throw new HttpError(403, "Alleen eigenaren en beheerders kunnen leden beheren.");
  }
}

/**
 * Maakt een standaardorganisatie met OWNER-membership voor een gebruiker.
 * Idempotent: als de gebruiker al een membership heeft gebeurt er niets.
 * Wordt aangeroepen bij nieuwe registraties (databaseHook) en door de seed.
 */
export async function ensureDefaultOrganization(
  userId: string,
  options: { name?: string; organizationName?: string } = {},
) {
  const existing = await prisma.membership.findFirst({ where: { userId } });
  if (existing) return existing;

  const profile = await prisma.userProfile.findFirst({ where: { userId } });
  const name =
    options.organizationName ||
    options.name ||
    (profile?.companyName ? profile.companyName : "") ||
    "Mijn organisatie";

  const organization = await prisma.organization.create({
    data: {
      name,
      memberships: { create: { userId, role: "OWNER" } },
    },
    include: { memberships: true },
  });
  return organization.memberships[0];
}
