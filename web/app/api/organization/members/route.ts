import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireRole } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isRole } from "@/lib/organization";
import { logSecurityEvent } from "@/lib/security";

const addMemberSchema = z.object({
  email: z.email("Voer een geldig e-mailadres in"),
  role: z.string().refine((value) => isRole(value), "Ongeldige rol"),
});

/**
 * Voegt een bestaande gebruiker toe aan de organisatie van de aanvrager.
 * Uitnodigen van gebruikers zónder account (per e-mail met signup-link) is
 * een bewuste vervolgstap — zie docs/implementatieplan.md.
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const input = addMemberSchema.parse(await request.json());
    const email = input.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new HttpError(404, "Geen account gevonden voor dit e-mailadres. De gebruiker moet eerst zelf registreren.");
    }
    if (user.id === ctx.userId) {
      throw new HttpError(409, "Je bent al lid van deze organisatie.");
    }

    const existing = await prisma.membership.findUnique({
      where: { userId_organizationId: { userId: user.id, organizationId: ctx.organizationId } },
    });
    if (existing) {
      throw new HttpError(409, "Deze gebruiker is al lid van de organisatie.");
    }

    const membership = await prisma.membership.create({
      data: { userId: user.id, organizationId: ctx.organizationId, role: input.role },
    });

    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_MEMBER_ADDED",
      metadata: { organizationId: ctx.organizationId, addedUserId: user.id, role: input.role },
    });

    return NextResponse.json(
      { membershipId: membership.id, userId: user.id, name: user.name, email: user.email, role: membership.role },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
