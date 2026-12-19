import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

function presentAdvice(advice: {
  id: string;
  agentKey: string;
  agentName: string;
  content: string;
  sources: string;
  model: string;
  createdAt: Date;
}) {
  let sources: { label: string; detail: string }[] = [];
  try {
    const parsed = JSON.parse(advice.sources);
    if (Array.isArray(parsed)) sources = parsed;
  } catch {
    sources = [];
  }
  return {
    id: advice.id,
    agentKey: advice.agentKey,
    agentName: advice.agentName,
    content: advice.content,
    sources,
    model: advice.model,
    createdAt: advice.createdAt,
  };
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const ctx = await requireUser();
    const { id } = await params;
    const meeting = await prisma.meeting.findFirst({
      where: { id, organizationId: ctx.organizationId },
      include: { advices: { orderBy: { createdAt: "asc" } } },
    });
    if (!meeting) throw new HttpError(404, "Vergadering niet gevonden");
    let agentKeys: string[] = [];
    try {
      const parsed = JSON.parse(meeting.agentKeys);
      if (Array.isArray(parsed)) agentKeys = parsed.filter((key) => typeof key === "string");
    } catch {
      agentKeys = [];
    }
    return NextResponse.json({
      id: meeting.id,
      question: meeting.question,
      agentKeys,
      status: meeting.status,
      createdAt: meeting.createdAt,
      completedAt: meeting.completedAt,
      advices: meeting.advices.map(presentAdvice),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.meeting.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Vergadering niet gevonden");
    // Adviezen worden via cascade-delete op de relatie mee verwijderd.
    await prisma.meeting.delete({ where: { id } });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "MEETING_DELETED",
      metadata: { meetingId: id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
