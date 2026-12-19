import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { saveUpload } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Kies een bestand");
    const url = await saveUpload(ctx, file);
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
