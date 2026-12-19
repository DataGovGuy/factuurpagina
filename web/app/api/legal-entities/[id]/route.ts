import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { legalEntityPatchSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = legalEntityPatchSchema.parse(await request.json());
    const existing = await prisma.legalEntity.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Juridische entiteit niet gevonden");
    const entity = await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.legalEntity.updateMany({
          where: { organizationId: ctx.organizationId, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.legalEntity.update({ where: { id }, data: input });
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "LEGAL_ENTITY_UPDATED",
      metadata: { entityId: entity.id },
    });
    return NextResponse.json(entity);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.legalEntity.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Juridische entiteit niet gevonden");
    await prisma.legalEntity.delete({ where: { id } });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "LEGAL_ENTITY_DELETED",
      metadata: { entityId: id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
