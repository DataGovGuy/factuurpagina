import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { isAgentKey } from "@/lib/agents";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

const meetingInputSchema = z.object({
  question: z.string().trim().min(1, "Stel een vraag aan het managementteam").max(4000),
  agentKeys: z
    .array(z.string().refine((value) => isAgentKey(value), "Onbekend boardlid"))
    .min(1, "Selecteer minimaal één boardlid")
    .max(10),
});

function presentMeeting(meeting: {
  id: string;
  question: string;
  agentKeys: string;
  status: string;
  createdAt: Date;
  completedAt: Date | null;
  _count?: { advices: number };
}) {
  let agentKeys: string[] = [];
  try {
    const parsed = JSON.parse(meeting.agentKeys);
    if (Array.isArray(parsed)) agentKeys = parsed.filter((key) => typeof key === "string");
  } catch {
    agentKeys = [];
  }
  return {
    id: meeting.id,
    question: meeting.question,
    agentKeys,
    status: meeting.status,
    createdAt: meeting.createdAt,
    completedAt: meeting.completedAt,
    adviceCount: meeting._count?.advices ?? 0,
  };
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const meetings = await prisma.meeting.findMany({
      where: { organizationId: ctx.organizationId },
      include: { _count: { select: { advices: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json(meetings.map(presentMeeting));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = meetingInputSchema.parse(await request.json());
    const meeting = await prisma.meeting.create({
      data: {
        organizationId: ctx.organizationId,
        question: input.question,
        agentKeys: JSON.stringify([...new Set(input.agentKeys)]),
        createdBy: ctx.userId,
      },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "MEETING_CREATED",
      metadata: { meetingId: meeting.id, agentCount: input.agentKeys.length },
    });
    return NextResponse.json(presentMeeting(meeting), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
