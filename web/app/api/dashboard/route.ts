import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/lib/api";
import { derivedStatus, ensureProfile, invoiceInclude, presentInvoice } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { presentExpense, presentTimeEntry } from "@/lib/serializers";

export async function GET() {
  try {
    const ctx = await requireUser();
    const organizationId = ctx.organizationId;
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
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
    const openInvoices = invoices.filter((invoice) =>
      invoice.documentType === "FACTUUR" && ["VERZONDEN", "TE_LAAT"].includes(derivedStatus(invoice)),
    );
    const overdue = invoices.filter((invoice) =>
      invoice.documentType === "FACTUUR" && derivedStatus(invoice) === "TE_LAAT",
    );
    return NextResponse.json({
      openInvoicesCents: openInvoices.reduce((sum, invoice) => sum + invoice.totalCents, 0),
      overdueInvoicesCents: overdue.reduce((sum, invoice) => sum + invoice.totalCents, 0),
      paidThisYearCents: invoices
        .filter((invoice) =>
          invoice.documentType === "FACTUUR" &&
          invoice.status === "BETAALD" &&
          invoice.paidAt !== null &&
          invoice.paidAt >= startOfYear,
        )
        .reduce((sum, invoice) => sum + invoice.totalCents, 0),
      unbilledHours: (unbilled._sum.durationMinutes || 0) / 60,
      activeTimer: activeTimer ? presentTimeEntry(activeTimer) : null,
      recentInvoices: invoices.slice(0, 5).map((invoice) => presentInvoice(invoice, profile)),
      recentExpenses: expenses.map(presentExpense),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
