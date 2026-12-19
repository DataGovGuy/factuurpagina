import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { clientInputSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = clientInputSchema.parse(await request.json());
    const existing = await prisma.client.findFirst({ where: { id, organizationId: ctx.organizationId } });
    if (!existing) throw new HttpError(404, "Klant niet gevonden");
    const client = await prisma.client.update({ where: { id }, data: input });
    return NextResponse.json(client);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.client.findFirst({
      where: { id, organizationId: ctx.organizationId },
      include: { _count: { select: { invoices: true, timeEntries: true } } },
    });
    if (!existing) throw new HttpError(404, "Klant niet gevonden");
    if (existing._count.invoices > 0 || existing._count.timeEntries > 0) {
      throw new HttpError(409, "Deze klant heeft facturen of uren en kan niet worden verwijderd.");
    }
    await prisma.client.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
