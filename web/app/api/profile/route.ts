import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser, requireWriter } from "@/lib/api";
import { isOwnedUploadUrl } from "@/lib/storage";
import { ensureProfile } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { profileInputSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireUser();
    return NextResponse.json(await ensureProfile(ctx));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = profileInputSchema.parse(await request.json());
    if (input.logoUrl && !isOwnedUploadUrl(ctx, input.logoUrl, true)) {
      throw new HttpError(400, "Gebruik een logo dat via deze applicatie is geüpload.");
    }
    const profile = await prisma.userProfile.upsert({
      where: { organizationId: ctx.organizationId },
      create: { ...input, userId: ctx.userId, organizationId: ctx.organizationId },
      update: input,
    });
    return NextResponse.json(profile);
  } catch (error) {
    return errorResponse(error);
  }
}
