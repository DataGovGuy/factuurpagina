import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/lib/api";
import { ensureProfile, invoiceInclude, presentInvoice } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { summarizeReceivables } from "@/lib/receivables";
import { presentExpense, presentTimeEntry } from "@/lib/serializers";

export async function GET() {
  try {
    const ctx = await requireUser();
    const organizationId = ctx.organizationId;
    const [invoices, expenses, activeTimer, unbilled, profile] = await Promise.all([
      prisma.invoice.findMany({
        where: { organizationId },
        include: invoiceInclude,
        orderBy: { updatedAt: "desc" },
      }),
      prisma.expense.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 5 }),
      prisma.timeEntry.findFirst({
        where: { organizationId, endTime: null },
        include: { client: { select: { id: true, companyName: true } } },
      }),
      prisma.timeEntry.aggregate({
        where: { organizationId, isBilled: false, endTime: { not: null } },
        _sum: { durationMinutes: true },
      }),
      ensureProfile(ctx),
    ]);
    const receivables = summarizeReceivables(invoices);
    return NextResponse.json({
      openInvoicesCents: receivables.openCents,
      overdueInvoicesCents: receivables.overdueCents,
      paidThisYearCents: receivables.receivedThisYearCents,
      unbilledHours: (unbilled._sum.durationMinutes || 0) / 60,
      activeTimer: activeTimer ? presentTimeEntry(activeTimer) : null,
      recentInvoices: invoices.slice(0, 5).map((invoice) => presentInvoice(invoice, profile)),
      recentExpenses: expenses.map(presentExpense),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
