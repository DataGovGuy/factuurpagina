import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { canDeleteExpense, expenseChangeError } from "@/lib/expense-rules";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { presentExpense } from "@/lib/serializers";
import { isOwnedUploadUrl } from "@/lib/storage";
import { expensePatchSchema } from "@/lib/validations";
import type { ExpenseStatus } from "@/types";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = expensePatchSchema.parse(await request.json());
    const existing = await prisma.expense.findFirst({ where: { id, organizationId: ctx.organizationId } });
    if (!existing) throw new HttpError(404, "Uitgave niet gevonden");
    const changeError = expenseChangeError(existing.status as ExpenseStatus, input);
    if (changeError) throw new HttpError(409, changeError);
    if (input.receiptImageUrl && !isOwnedUploadUrl(ctx, input.receiptImageUrl)) {
      throw new HttpError(400, "Ongeldige bon-url: alleen eigen geuploade bestanden zijn toegestaan.");
    }
    const amountExclCents = input.amountExclCents ?? existing.amountExclCents;
    const vatAmountCents = input.vatAmountCents ?? existing.vatAmountCents;
    // De status in de voorwaarde voorkomt dat een gelijktijdige verwerking
    // alsnog wordt overschreven.
    const updated = await prisma.expense.updateMany({
      where: { id, organizationId: ctx.organizationId, status: existing.status },
      data: {
        ...input,
        date: input.date ? new Date(`${input.date}T12:00:00`) : existing.date,
        totalCents: amountExclCents + vatAmountCents,
      },
    });
    if (updated.count !== 1) throw new HttpError(409, "De bon is ondertussen gewijzigd. Vernieuw de pagina en probeer opnieuw.");
    if (input.status && input.status !== existing.status) {
      await logSecurityEvent({
        userId: ctx.userId,
        type: input.status === "VERVALLEN" ? "EXPENSE_VOIDED" : "EXPENSE_PROCESSED",
        metadata: { organizationId: ctx.organizationId, expenseId: id },
      });
    }
    const expense = await prisma.expense.findFirstOrThrow({ where: { id, organizationId: ctx.organizationId } });
    return NextResponse.json(presentExpense(expense));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const existing = await prisma.expense.findFirst({ where: { id, organizationId: ctx.organizationId } });
    if (!existing) throw new HttpError(404, "Uitgave niet gevonden");
    if (!canDeleteExpense(existing.status as ExpenseStatus)) {
      throw new HttpError(409, "Een verwerkte bon hoort bij je administratie en kan niet worden verwijderd.");
    }
    const result = await prisma.expense.deleteMany({
      where: { id, organizationId: ctx.organizationId, status: "TE_CONTROLEREN" },
    });
    if (result.count !== 1) throw new HttpError(409, "De bon is ondertussen verwerkt of verwijderd.");
    await logSecurityEvent({
      userId: ctx.userId,
      type: "EXPENSE_DELETED",
      metadata: { organizationId: ctx.organizationId, expenseId: id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
