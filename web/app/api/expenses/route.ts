import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { presentExpense } from "@/lib/serializers";
import { isOwnedUploadUrl } from "@/lib/storage";
import { expenseInputSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireUser();
    const expenses = await prisma.expense.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { date: "desc" },
    });
    return NextResponse.json(expenses.map(presentExpense));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = expenseInputSchema.parse(await request.json());
    // Alleen eigen uploads als bon-url toestaan (review 2026-12-19): voorkomt
    // dat leden willekeurige externe URL's delen die collega's openen.
    if (input.receiptImageUrl && !isOwnedUploadUrl(ctx, input.receiptImageUrl)) {
      throw new HttpError(400, "Ongeldige bon-url: alleen eigen geuploade bestanden zijn toegestaan.");
    }
    const expense = await prisma.expense.create({
      data: {
        ...input,
        userId: ctx.userId,
        organizationId: ctx.organizationId,
        date: new Date(`${input.date}T12:00:00`),
        totalCents: input.amountExclCents + input.vatAmountCents,
      },
    });
    if (expense.status === "VERWERKT") {
      await logSecurityEvent({
        userId: ctx.userId,
        type: "EXPENSE_PROCESSED",
        metadata: { organizationId: ctx.organizationId, expenseId: expense.id },
      });
    }
    return NextResponse.json(presentExpense(expense), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
