import { NextResponse } from "next/server";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { legalEntityInputSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireUser();
    const entities = await prisma.legalEntity.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
    return NextResponse.json(entities);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = legalEntityInputSchema.parse(await request.json());
    const entity = await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.legalEntity.updateMany({
          where: { organizationId: ctx.organizationId },
          data: { isDefault: false },
        });
      }
      return tx.legalEntity.create({
        data: { ...input, organizationId: ctx.organizationId },
      });
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "LEGAL_ENTITY_CREATED",
      metadata: { entityId: entity.id, name: entity.name },
    });
    return NextResponse.json(entity, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
