import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, HttpError, requireUser } from "@/lib/api";
import { auth } from "@/lib/auth";
import { sendEmailChangeNotice } from "@/lib/email";
import { logSecurityEvent } from "@/lib/security";

const changeEmailSchema = z.object({
  newEmail: z.email("Voer een geldig e-mailadres in"),
  // Re-authentication: the current password is required before an email
  // change can be requested.
  password: z.string().min(1, "Voer je huidige wachtwoord in"),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const input = changeEmailSchema.parse(await request.json());
    const requestHeaders = await headers();

    // Verify the current password before allowing a sensitive change.
    await auth.api.verifyPassword({
      body: { password: input.password },
      headers: requestHeaders,
    });

    const normalized = input.newEmail.trim().toLowerCase();
    if (normalized === ctx.user.email.toLowerCase()) {
      throw new HttpError(400, "Dit is al je huidige e-mailadres");
    }

    // Better Auth sends a verification link to the NEW address; the change
    // only becomes active after that address is verified.
    await auth.api.changeEmail({
      body: {
        newEmail: normalized,
        callbackURL: "/beveiliging?email=verify",
      },
      headers: requestHeaders,
    });

    await logSecurityEvent({
      userId: ctx.user.id,
      type: "AUTH_EMAIL_CHANGE_REQUESTED",
    });
    // Notify the current address so abuse is visible to the account owner.
    await sendEmailChangeNotice({
      to: ctx.user.email,
      name: ctx.user.name,
      newEmail: normalized,
    });

    return NextResponse.json({ status: true });
  } catch (error) {
    if (error instanceof Error && "status" in error) {
      const status = (error as { status: string }).status;
      if (status === "BAD_REQUEST" || status === "UNAUTHORIZED") {
        return NextResponse.json(
          { error: "Je huidige wachtwoord is onjuist" },
          { status: 400 },
        );
      }
    }
    return errorResponse(error);
  }
}
