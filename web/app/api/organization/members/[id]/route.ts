import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireRole } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isRole } from "@/lib/organization";
import { logSecurityEvent } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

const roleSchema = z.object({
  role: z.string().refine((value) => isRole(value), "Ongeldige rol"),
});

/**
 * Bewaakt de invariant dat een organisatie altijd minstens één OWNER behoudt.
 * Gooit een HttpError als de wijziging de laatste OWNER zou raken.
 */
async function assertNotLastOwner(organizationId: string, membershipId: string) {
  const target = await prisma.membership.findFirst({
    where: { id: membershipId, organizationId },
  });
  if (!target) throw new HttpError(404, "Lid niet gevonden");
  if (target.role !== "OWNER") return target;
  const ownerCount = await prisma.membership.count({
    where: { organizationId, role: "OWNER" },
  });
  if (ownerCount <= 1) {
    throw new HttpError(409, "De organisatie moet minstens één eigenaar behouden. Wijs eerst een andere eigenaar aan.");
  }
  return target;
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { id } = await params;
    const input = roleSchema.parse(await request.json());
    const target = await assertNotLastOwner(ctx.organizationId, id);

    const membership = await prisma.membership.update({
      where: { id: target.id },
      data: { role: input.role },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_MEMBER_ROLE_CHANGED",
      metadata: { organizationId: ctx.organizationId, membershipId: target.id, role: input.role },
    });
    return NextResponse.json({ membershipId: membership.id, role: membership.role });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { id } = await params;
    const target = await assertNotLastOwner(ctx.organizationId, id);

    await prisma.membership.delete({ where: { id: target.id } });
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
