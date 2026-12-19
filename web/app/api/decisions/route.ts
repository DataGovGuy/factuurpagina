import { NextResponse } from "next/server";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { decisionInputSchema } from "@/lib/validations";

function presentDecision(decision: {
  id: string;
  title: string;
  context: string;
  decision: string;
  decidedAt: Date;
  createdBy: string;
  createdAt: Date;
}) {
  return {
    ...decision,
    decidedAt: decision.decidedAt.toISOString().slice(0, 10),
  };
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const decisions = await prisma.decision.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { decidedAt: "desc" },
    });
    return NextResponse.json(decisions.map(presentDecision));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = decisionInputSchema.parse(await request.json());
    const decision = await prisma.decision.create({
      data: {
        organizationId: ctx.organizationId,
        title: input.title,
        context: input.context,
        decision: input.decision,
        decidedAt: input.decidedAt ? new Date(`${input.decidedAt}T12:00:00`) : new Date(),
        createdBy: ctx.userId,
      },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "DECISION_CREATED",
      metadata: { decisionId: decision.id, title: decision.title },
    });
    return NextResponse.json(presentDecision(decision), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
