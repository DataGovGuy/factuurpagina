import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.decision.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Besluit niet gevonden");
    await prisma.decision.delete({ where: { id } });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "DECISION_DELETED",
      metadata: { decisionId: id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
