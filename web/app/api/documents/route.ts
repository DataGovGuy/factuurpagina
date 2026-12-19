import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { saveUpload } from "@/lib/storage";

export async function GET() {
  try {
    const ctx = await requireUser();
    const documents = await prisma.document.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(documents);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new HttpError(400, "Selecteer een bestand om te uploaden");
    }
    const rawName = formData.get("name");
    const name =
      typeof rawName === "string" && rawName.trim().length > 0
        ? rawName.trim().slice(0, 200)
        : file.name.slice(0, 200);
    const url = await saveUpload(ctx, file);
    const document = await prisma.document.create({
      data: {
        organizationId: ctx.organizationId,
        name,
        url,
        contentType: file.type,
        sizeBytes: file.size,
        uploadedBy: ctx.userId,
      },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "DOC_UPLOADED",
      metadata: { documentId: document.id, name: document.name, sizeBytes: document.sizeBytes },
    });
    return NextResponse.json(document, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
