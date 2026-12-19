import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSessionUser } from "./auth";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Server-side guard for all authenticated API routes.
 *
 * Requires a valid session AND a verified email address. Every resource
 * query must additionally scope on the returned user id, so users can never
 * reach another account's invoices, clients or company data.
 */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Niet aangemeld");
  if (!user.emailVerified) {
    throw new HttpError(403, "Bevestig eerst je e-mailadres");
  }
  return user;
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
