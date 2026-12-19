import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { deleteUpload } from "@/lib/storage";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.document.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!existing) throw new HttpError(404, "Document niet gevonden");
    // Eerst het DB-record verwijderen, daarna pas het bestand (review 2026-12-19):
    // faalt het verwijderen van het bestand, dan blijft hooguit een wees-bestand
    // over in plaats van een record dat naar een ontbrekend bestand wijst.
    await prisma.document.delete({ where: { id } });
    await deleteUpload(ctx, existing.url).catch((error: unknown) => {
      console.error("Bestand verwijderen mislukt (record is al weg)", { documentId: id, error });
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "DOC_DELETED",
      metadata: { documentId: id, name: existing.name },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
