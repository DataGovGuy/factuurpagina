import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentTimeEntry } from "@/lib/serializers";
import { timeEntryPatchSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = timeEntryPatchSchema.parse(await request.json());
    const existing = await prisma.timeEntry.findFirst({ where: { id, organizationId: ctx.organizationId } });
    if (!existing) throw new HttpError(404, "Urenregistratie niet gevonden");
    if (existing.invoiceId || existing.isBilled) {
      throw new HttpError(409, "Gefactureerde of gekoppelde uren zijn vergrendeld.");
    }
    if (input.clientId) {
      const client = await prisma.client.findFirst({ where: { id: input.clientId, organizationId: ctx.organizationId } });
      if (!client) throw new HttpError(404, "Klant niet gevonden");
    }
    const startTime = input.startTime ? new Date(input.startTime) : existing.startTime;
    const endTime = input.endTime !== undefined
      ? input.endTime ? new Date(input.endTime) : null
      : existing.endTime;
    if (Number.isNaN(startTime.getTime()) || (endTime && Number.isNaN(endTime.getTime()))) {
      throw new HttpError(400, "Ongeldige datum of tijd");
    }
    if (endTime && endTime <= startTime) throw new HttpError(400, "Eindtijd moet na starttijd liggen");
    if (!endTime) {
      const otherActive = await prisma.timeEntry.findFirst({
        where: { userId: ctx.userId, endTime: null, id: { not: id } },
      });
      if (otherActive) throw new HttpError(409, "Er loopt al een andere timer.");
    }
    const updated = await prisma.timeEntry.updateMany({
      where: { id, organizationId: ctx.organizationId, isBilled: false, invoiceId: null },
      data: {
        clientId: input.clientId,
        projectName: input.projectName,
        description: input.description,
        startTime,
        endTime,
        durationMinutes: endTime
          ? Math.round((endTime.getTime() - startTime.getTime()) / 60000)
          : input.durationMinutes ?? existing.durationMinutes,
        hourlyRateCents: input.hourlyRateCents,
      },
    });
    if (updated.count !== 1) throw new HttpError(409, "De uren zijn inmiddels gefactureerd of vergrendeld.");
    const entry = await prisma.timeEntry.findFirstOrThrow({
      where: { id, organizationId: ctx.organizationId },
      include: { client: { select: { id: true, companyName: true } } },
    });
    return NextResponse.json(presentTimeEntry(entry));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.timeEntry.findFirst({ where: { id, organizationId: ctx.organizationId } });
    if (!existing) throw new HttpError(404, "Urenregistratie niet gevonden");
    if (existing.invoiceId || existing.isBilled) {
      throw new HttpError(409, "Gefactureerde of gekoppelde uren kunnen niet worden verwijderd.");
    }
    const deleted = await prisma.timeEntry.deleteMany({
      where: { id, organizationId: ctx.organizationId, isBilled: false, invoiceId: null },
    });
    if (deleted.count !== 1) throw new HttpError(409, "De uren zijn inmiddels vergrendeld.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
