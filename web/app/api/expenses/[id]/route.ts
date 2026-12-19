import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentExpense } from "@/lib/serializers";
import { isOwnedUploadUrl } from "@/lib/storage";
import { expensePatchSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = expensePatchSchema.parse(await request.json());
    const existing = await prisma.expense.findFirst({ where: { id, organizationId: ctx.organizationId } });
    if (!existing) throw new HttpError(404, "Uitgave niet gevonden");
    if (input.receiptImageUrl && !isOwnedUploadUrl(ctx, input.receiptImageUrl)) {
      throw new HttpError(400, "Ongeldige bon-url: alleen eigen geuploade bestanden zijn toegestaan.");
    }
    const amountExclCents = input.amountExclCents ?? existing.amountExclCents;
    const vatAmountCents = input.vatAmountCents ?? existing.vatAmountCents;
    const expense = await prisma.expense.update({
      where: { id },
      data: {
        ...input,
        date: input.date ? new Date(`${input.date}T12:00:00`) : existing.date,
        totalCents: amountExclCents + vatAmountCents,
      },
    });
    return NextResponse.json(presentExpense(expense));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const result = await prisma.expense.deleteMany({ where: { id, organizationId: ctx.organizationId } });
    if (!result.count) throw new HttpError(404, "Uitgave niet gevonden");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
