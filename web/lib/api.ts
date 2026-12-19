import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { getSessionUser } from "./auth";
import { HttpError } from "./errors";
import { requireOrgContext, canWrite, type OrgContext, type Role } from "./organization";

export { HttpError } from "./errors";

export const ACTIVE_ORG_COOKIE = "active_organization";

export type RequestContext = OrgContext & {
  user: {
    id: string;
    name: string;
    email: string;
  };
};

/**
 * Server-side guard voor alle geauthenticeerde API-routes.
 *
 * Vereist een geldige sessie, een geverifieerd e-mailadres én een lidmaatschap
 * van een organisatie. Levert de organisatiecontext (tenant) en rol, zodat
 * elke query kan scoppen op `organizationId` en schrijfacties rol-gecontroleerd
 * kunnen worden. Users kunnen zo nooit bij data van een andere organisatie.
 */
export async function requireUser(): Promise<RequestContext> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Niet aangemeld");
  if (!user.emailVerified) {
    throw new HttpError(403, "Bevestig eerst je e-mailadres");
  }
  const org = await requireOrgContext(user.id, (await cookies()).get(ACTIVE_ORG_COOKIE)?.value);
  return {
    ...org,
    user: { id: user.id, name: user.name, email: user.email },
  };
}

/** Variant die ook schrijftrechten afdwingt (VIEWER en ADVISOR zijn read-only). */
export async function requireWriter(): Promise<RequestContext> {
  const ctx = await requireUser();
  if (!canWrite(ctx.role)) {
    throw new HttpError(403, "Je rol (alleen-lezen) staat deze wijziging niet toe.");
  }
  return ctx;
}

/** Variant die een specifieke rol of rollen vereist. */
export async function requireRole(roles: Role[]): Promise<RequestContext> {
  const ctx = await requireUser();
  if (!roles.includes(ctx.role)) {
    throw new HttpError(403, "Je rol staat deze actie niet toe.");
  }
  return ctx;
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Controleer de ingevulde gegevens",
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }
  console.error(error);
  return NextResponse.json({ error: "Er is een onverwachte fout opgetreden" }, { status: 500 });
}
