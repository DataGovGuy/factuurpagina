import { NextResponse } from "next/server";
import { z } from "zod";
import { ACTIVE_ORG_COOKIE, errorResponse, requireUser } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const switchSchema = z.object({
  organizationId: z.string().min(1),
});

/**
 * Wisselt de actieve organisatie van de ingelogde gebruiker.
 * De keuze wordt bewaard in een httpOnly-cookie; de server controleert
 * altijd of de gebruiker echt lid is van de gekozen organisatie.
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const input = switchSchema.parse(await request.json());

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: ctx.userId, organizationId: input.organizationId },
      },
      include: { organization: true },
    });
    if (!membership) {
      throw new HttpError(403, "Je bent geen lid van deze organisatie.");
    }

    const response = NextResponse.json({
      organization: { id: membership.organizationId, name: membership.organization.name },
      role: membership.role,
    });
    response.cookies.set(ACTIVE_ORG_COOKIE, membership.organizationId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
