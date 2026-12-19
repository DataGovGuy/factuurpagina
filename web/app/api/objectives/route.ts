import { NextResponse } from "next/server";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { objectiveInputSchema } from "@/lib/validations";

function presentObjective(objective: {
  id: string;
  title: string;
  description: string;
  status: string;
  targetDate: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...objective,
    targetDate: objective.targetDate ? objective.targetDate.toISOString().slice(0, 10) : null,
  };
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const objectives = await prisma.objective.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(objectives.map(presentObjective));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = objectiveInputSchema.parse(await request.json());
    const objective = await prisma.objective.create({
      data: {
        organizationId: ctx.organizationId,
        title: input.title,
        description: input.description,
        status: input.status,
        targetDate: input.targetDate ? new Date(`${input.targetDate}T12:00:00`) : null,
        createdBy: ctx.userId,
      },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "OBJECTIVE_CREATED",
      metadata: { objectiveId: objective.id, title: objective.title },
    });
    return NextResponse.json(presentObjective(objective), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
