import { NextResponse } from "next/server";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentExpense } from "@/lib/serializers";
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
    const expense = await prisma.expense.create({
      data: {
        ...input,
        userId: ctx.userId,
        organizationId: ctx.organizationId,
        date: new Date(`${input.date}T12:00:00`),
        totalCents: input.amountExclCents + input.vatAmountCents,
      },
    });
    return NextResponse.json(presentExpense(expense), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
