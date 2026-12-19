import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/lib/api";
import { auth } from "@/lib/auth";
import { sendPasswordChangedEmail } from "@/lib/email";
import { logSecurityEvent } from "@/lib/security";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Voer je huidige wachtwoord in"),
  newPassword: z
    .string()
    .min(8, "Je nieuwe wachtwoord moet minimaal 8 tekens bevatten")
    .max(128, "Je nieuwe wachtwoord mag maximaal 128 tekens bevatten"),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const input = changePasswordSchema.parse(await request.json());
    const requestHeaders = await headers();

    // revokeOtherSessions maakt een nieuwe sessie aan voor het huidige
    // apparaat. Die sessiecookie moet expliciet worden doorgegeven aan de
    // response, anders blijft de browser met een ongeldige cookie achter.
    const result = await auth.api.changePassword({
      body: {
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: true,
      },
      headers: requestHeaders,
      returnHeaders: true,
    });

    await logSecurityEvent({ userId: ctx.user.id, type: "AUTH_PASSWORD_CHANGED" });
    await sendPasswordChangedEmail({ to: ctx.user.email, name: ctx.user.name });

    const response = NextResponse.json({ status: true });
    for (const cookie of result.headers.getSetCookie()) {
      response.headers.append("set-cookie", cookie);
    }
    return response;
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
