import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { objectivePatchSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = objectivePatchSchema.parse(await request.json());
    const existing = await prisma.objective.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Doelstelling niet gevonden");
    const objective = await prisma.objective.update({
      where: { id },
      data: {
        ...input,
        targetDate:
          input.targetDate === undefined
            ? undefined
            : input.targetDate
              ? new Date(`${input.targetDate}T12:00:00`)
              : null,
      },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "OBJECTIVE_UPDATED",
      metadata: { objectiveId: objective.id },
    });
    return NextResponse.json({
      ...objective,
      targetDate: objective.targetDate ? objective.targetDate.toISOString().slice(0, 10) : null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.objective.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Doelstelling niet gevonden");
    await prisma.objective.delete({ where: { id } });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "OBJECTIVE_DELETED",
      metadata: { objectiveId: id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
