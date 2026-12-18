import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser } from "@/lib/api";
import { saveUpload } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Kies een bestand");
    const url = await saveUpload(user.id, file);
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
