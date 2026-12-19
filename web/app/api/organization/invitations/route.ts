import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireRole } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { sendOrganizationInvitationEmail } from "@/lib/email";
import {
  INVITATION_TTL_MS,
  generateInvitationToken,
  hashInvitationToken,
} from "@/lib/invitations";
import { isRole, ROLE_LABELS, type Role } from "@/lib/organization";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

export const runtime = "nodejs";

const inviteSchema = z.object({
  email: z.email("Voer een geldig e-mailadres in"),
  role: z.string().refine((value) => isRole(value), "Ongeldige rol"),
});

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000"
  );
}

/**
 * Lijst van openstaande uitnodigingen van de actieve organisatie.
 * Alleen OWNER en ADMIN; ADVISOR ziet conform de architectuur geen ledengegevens.
 */
export async function GET() {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const invitations = await prisma.organizationInvitation.findMany({
      where: {
        organizationId: ctx.organizationId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(
      invitations.map((invitation) => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        roleLabel: ROLE_LABELS[isRole(invitation.role) ? invitation.role as Role : "VIEWER"] ?? invitation.role,
        expiresAt: invitation.expiresAt.toISOString(),
        createdAt: invitation.createdAt.toISOString(),
      })),
    );
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Maakt een uitnodiging en verstuurt de e-mail met een eenmalige link.
 * De response is bewust neutraal: of er al een account bestaat voor het
 * adres wordt niet prijsgegeven (review 2026-12-19). De ontvanger moet
 * zelf accepteren; zonder acceptatie wordt niemand lid.
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const input = inviteSchema.parse(await request.json());
    const email = input.email.trim().toLowerCase();
    const role = input.role as Role;

    // Alleen een OWNER mag de rol OWNER verlenen (consistent met ledenbeheer).
    if (role === "OWNER" && ctx.role !== "OWNER") {
      throw new HttpError(403, "Alleen een eigenaar kan de rol eigenaar verlenen.");
    }

    const organization = await prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { name: true },
    });
    if (!organization) throw new HttpError(404, "Organisatie niet gevonden");

    // Al lid? Dan is een uitnodiging niet nodig.
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const membership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: { userId: existingUser.id, organizationId: ctx.organizationId },
        },
      });
      if (membership) throw new HttpError(409, "Deze gebruiker is al lid van de organisatie.");
    }

    const token = generateInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    // Bestaande openstaande uitnodiging voor dit adres? Vervang die (opnieuw uitnodigen).
    const pending = await prisma.organizationInvitation.findFirst({
      where: { organizationId: ctx.organizationId, email, acceptedAt: null },
    });

    const invitation = pending
      ? await prisma.organizationInvitation.update({
          where: { id: pending.id },
          data: { tokenHash: hashInvitationToken(token), role, expiresAt, createdBy: ctx.userId },
        })
      : await prisma.organizationInvitation.create({
          data: {
            organizationId: ctx.organizationId,
            email,
            role,
            tokenHash: hashInvitationToken(token),
            expiresAt,
            createdBy: ctx.userId,
          },
        });

    try {
      await sendOrganizationInvitationEmail({
        to: email,
        organizationName: organization.name,
        roleLabel: ROLE_LABELS[role],
        url: `${appUrl()}/uitnodiging?token=${token}`,
        expiresAt,
      });
    } catch (error) {
      // E-mail mislukt: de uitnodiging zonder verzonden mail verwijderen,
      // zodat er geen ongebruikte tokens in de database blijven staan.
      await prisma.organizationInvitation.delete({ where: { id: invitation.id } }).catch(() => undefined);
      throw error;
    }

    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_INVITATION_CREATED",
      metadata: { organizationId: ctx.organizationId, invitationId: invitation.id, role },
    });

    return NextResponse.json(
      { ok: true, message: `Uitnodiging verzonden naar ${email}.` },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
