import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser } from "@/lib/api";
import { isOwnedUploadUrl } from "@/lib/storage";
import { ensureProfile } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { profileInputSchema } from "@/lib/validations";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await ensureProfile(user.id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const input = profileInputSchema.parse(await request.json());
    if (input.logoUrl && !isOwnedUploadUrl(user.id, input.logoUrl, true)) {
      throw new HttpError(400, "Gebruik een logo dat via deze applicatie is geüpload.");
    }
    const profile = await prisma.userProfile.upsert({
      where: { userId: user.id },
      create: { ...input, userId: user.id },
      update: input,
    });
    return NextResponse.json(profile);
  } catch (error) {
    return errorResponse(error);
  }
}
