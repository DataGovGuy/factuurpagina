import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { findValidInvitation } from "@/lib/invitations";
import { isRole, ROLE_LABELS, type Role } from "@/lib/organization";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

export const runtime = "nodejs";

/**
 * Valideert een uitnodigingstoken zonder inloggen (voor de acceptatiepagina).
 * De token is een geheime capability-link; wie hem heeft, heeft de e-mail
 * ontvangen. Er wordt bewust geen account-informatie prijsgegeven.
 */
export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get("token") ?? "";
    if (!token) throw new HttpError(400, "Geen token meegegeven.");
    const invitation = await findValidInvitation(token);
    const role = isRole(invitation.role) ? (invitation.role as Role) : "VIEWER";
    return NextResponse.json({
      organizationName: invitation.organization.name,
      email: invitation.email,
      role,
      roleLabel: ROLE_LABELS[role],
      expiresAt: invitation.expiresAt.toISOString(),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Accepteert een uitnodiging. Vereist een ingelogde gebruiker waarvan het
 * e-mailadres overeenkomt met de uitnodiging; zo blijft lidmaatschap altijd
 * met toestemming van de ontvanger (review 2026-12-19).
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const { token } = z.object({ token: z.string().min(1) }).parse(await request.json());
    const invitation = await findValidInvitation(token);

    const user = await prisma.user.findUnique({ where: { id: ctx.userId } });
    if (!user) throw new HttpError(404, "Gebruiker niet gevonden.");
    if (user.email.trim().toLowerCase() !== invitation.email.trim().toLowerCase()) {
      throw new HttpError(
        403,
        `Deze uitnodiging is voor ${invitation.email}. Log in met dat e-mailadres om hem te accepteren.`,
      );
    }

    const existing = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: user.id, organizationId: invitation.organizationId },
      },
    });
    if (existing) throw new HttpError(409, "Je bent al lid van deze organisatie.");

    const membership = await prisma.$transaction(async (tx) => {
      const created = await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: invitation.organizationId,
          role: invitation.role,
        },
      });
      // Eenmalig gebruik: markeer de uitnodiging als geaccepteerd.
      await tx.organizationInvitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });
      return created;
    });

    await logSecurityEvent({
      userId: user.id,
      type: "ORG_INVITATION_ACCEPTED",
      metadata: {
        organizationId: invitation.organizationId,
        invitationId: invitation.id,
        role: invitation.role,
      },
    });

    return NextResponse.json({
      ok: true,
      membershipId: membership.id,
      organizationId: invitation.organizationId,
      organizationName: invitation.organization.name,
      role: membership.role,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
