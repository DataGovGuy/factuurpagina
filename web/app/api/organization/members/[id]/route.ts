import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireRole } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isRole } from "@/lib/organization";
import { logSecurityEvent } from "@/lib/security";
import { Prisma } from "@/lib/generated/prisma/client";

type Context = { params: Promise<{ id: string }> };

const roleSchema = z.object({
  role: z.string().refine((value) => isRole(value), "Ongeldige rol"),
});

/**
 * Regels voor ledenbeheer (aangescherpt na beveiligingsreview 2026-12-19):
 * - Niemand wijzigt de eigen rol of verwijdert zichzelf.
 * - Alleen een OWNER mag de rol OWNER toekennen of een OWNER wijzigen/verwijderen.
 * - De last-owner-check en de wijziging gebeuren in één transactie, zodat er
 *   nooit een moment is waarop de organisatie zonder eigenaar zit.
 */
async function loadTarget(organizationId: string, membershipId: string) {
  const target = await prisma.membership.findFirst({
    where: { id: membershipId, organizationId },
  });
  if (!target) throw new HttpError(404, "Lid niet gevonden");
  return target;
}

function assertMayTouchOwner(actorRole: string, targetRole: string, nextRole?: string) {
  const touchesOwner = targetRole === "OWNER" || nextRole === "OWNER";
  if (touchesOwner && actorRole !== "OWNER") {
    throw new HttpError(403, "Alleen een eigenaar kan eigenaren aanwijzen, wijzigen of verwijderen.");
  }
}

async function assertNotLastOwnerTx(
  tx: Prisma.TransactionClient,
  organizationId: string,
  targetRole: string,
) {
  if (targetRole !== "OWNER") return;
  const ownerCount = await tx.membership.count({
    where: { organizationId, role: "OWNER" },
  });
  if (ownerCount <= 1) {
    throw new HttpError(409, "De organisatie moet minstens één eigenaar behouden. Wijs eerst een andere eigenaar aan.");
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { id } = await params;
    const input = roleSchema.parse(await request.json());
    const target = await loadTarget(ctx.organizationId, id);

    if (target.userId === ctx.userId) {
      throw new HttpError(409, "Je kunt je eigen rol niet wijzigen. Vraag een andere eigenaar dit te doen.");
    }
    assertMayTouchOwner(ctx.role, target.role, input.role);

    await prisma.$transaction(async (tx) => {
      if (target.role === "OWNER" && input.role !== "OWNER") {
        await assertNotLastOwnerTx(tx, ctx.organizationId, target.role);
      }
      await tx.membership.update({
        where: { id: target.id },
        data: { role: input.role },
      });
    });

    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_MEMBER_ROLE_CHANGED",
      metadata: { organizationId: ctx.organizationId, membershipId: target.id, role: input.role },
    });
    return NextResponse.json({ membershipId: target.id, role: input.role });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { id } = await params;
    const target = await loadTarget(ctx.organizationId, id);

    if (target.userId === ctx.userId) {
      throw new HttpError(409, "Je kunt jezelf niet verwijderen. Vraag een andere eigenaar dit te doen.");
    }
    assertMayTouchOwner(ctx.role, target.role);

    await prisma.$transaction(async (tx) => {
      await assertNotLastOwnerTx(tx, ctx.organizationId, target.role);
      await tx.membership.delete({ where: { id: target.id } });
    });

    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_MEMBER_REMOVED",
      metadata: { organizationId: ctx.organizationId, membershipId: target.id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
