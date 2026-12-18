import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentTimeEntry } from "@/lib/serializers";
import { timeEntryInputSchema } from "@/lib/validations";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const isBilled = searchParams.get("isBilled");
    const active = searchParams.get("active");
    const entries = await prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        clientId: clientId || undefined,
        isBilled: isBilled === null ? undefined : isBilled === "true",
        endTime: active === "true" ? null : undefined,
      },
      include: { client: { select: { id: true, companyName: true } } },
      orderBy: { startTime: "desc" },
    });
    return NextResponse.json(entries.map(presentTimeEntry));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = timeEntryInputSchema.parse(await request.json());
    const client = await prisma.client.findFirst({ where: { id: input.clientId, userId: user.id } });
    if (!client) throw new HttpError(404, "Klant niet gevonden");
    const startTime = new Date(input.startTime);
    if (Number.isNaN(startTime.getTime())) throw new HttpError(400, "Ongeldige starttijd");
    const endTime = input.endTime ? new Date(input.endTime) : null;
    if (endTime && Number.isNaN(endTime.getTime())) throw new HttpError(400, "Ongeldige eindtijd");
    if (endTime && endTime <= startTime) throw new HttpError(400, "Eindtijd moet na starttijd liggen");
    if (!endTime) {
      const active = await prisma.timeEntry.findFirst({ where: { userId: user.id, endTime: null } });
      if (active) throw new HttpError(409, "Er loopt al een timer. Stop deze eerst.");
    }
    const entry = await prisma.timeEntry.create({
      data: {
        userId: user.id,
        clientId: client.id,
        projectName: input.projectName,
        description: input.description,
        startTime,
        endTime,
        durationMinutes: endTime
          ? Math.round((endTime.getTime() - startTime.getTime()) / 60000)
          : input.durationMinutes ?? null,
        hourlyRateCents: input.hourlyRateCents,
      },
      include: { client: { select: { id: true, companyName: true } } },
    });
    return NextResponse.json(presentTimeEntry(entry), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
