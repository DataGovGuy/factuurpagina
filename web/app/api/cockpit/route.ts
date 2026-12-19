import { NextResponse } from "next/server";
import { agents } from "@/lib/agents";
import { isAiConfigured } from "@/lib/ai/config";
import { errorResponse, requireUser } from "@/lib/api";
import type { AgendaItem, CockpitData } from "@/lib/cockpit";
import { dayKey, daysBetween } from "@/lib/dates";
import { canWrite } from "@/lib/organization";
import { prisma } from "@/lib/prisma";
import { summarizeReceivables } from "@/lib/receivables";

/**
 * Cockpit-data: een agenda met zaken die aandacht vragen, de doelen met hun
 * streefdatum, debiteurencijfers en het laatste besluit. Alles gescoped op de
 * actieve organisatie en uitsluitend uit vastgelegde gegevens.
 */
export async function GET() {
  try {
    const ctx = await requireUser();
    const organizationId = ctx.organizationId;
    const now = new Date();
    const today = dayKey(now);
    const aiConfigured = isAiConfigured();

    const [documents, objectives, expenses, meetings, latestDecision] = await Promise.all([
      prisma.invoice.findMany({
        where: { organizationId, documentType: { in: ["FACTUUR", "CREDITNOTA"] }, status: { not: "CONCEPT" } },
        select: {
          id: true,
          documentType: true,
          status: true,
          dueDate: true,
          paidAt: true,
          totalCents: true,
          creditOfId: true,
          invoiceNumber: true,
          client: { select: { companyName: true } },
        },
      }),
      prisma.objective.findMany({
        where: { organizationId, status: "ACTIEF" },
        select: { id: true, title: true, targetDate: true },
        orderBy: { targetDate: "asc" },
      }),
      prisma.expense.findMany({
        where: { organizationId, status: "TE_CONTROLEREN" },
        select: { supplier: true, totalCents: true },
      }),
      // Zonder AI-provider kan niemand een open vergadering starten; dan is het geen actie.
      aiConfigured
        ? prisma.meeting.findMany({
            where: { organizationId, status: "OPEN" },
            select: { id: true, question: true, createdAt: true },
            orderBy: { createdAt: "asc" },
          })
        : [],
      prisma.decision.findFirst({
        where: { organizationId },
        select: { id: true, title: true, decision: true, decidedAt: true },
        orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const receivables = summarizeReceivables(documents, now);
    const planned = objectives.flatMap((objective) =>
      objective.targetDate
        ? [{ id: objective.id, title: objective.title, targetDay: dayKey(objective.targetDate) }]
        : [],
    );

    const agenda: AgendaItem[] = [
      ...receivables.overdue.map(({ invoice, dueDay, amountCents }) => ({
        kind: "invoice" as const,
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        clientName: invoice.client.companyName,
        dueDay,
        daysLate: daysBetween(dueDay, today),
        amountCents,
      })),
      ...planned
        .filter((objective) => objective.targetDay < today)
        .map((objective) => ({ kind: "objective" as const, ...objective })),
      ...meetings.map((meeting) => ({
        kind: "meeting" as const,
        id: meeting.id,
        question: meeting.question,
        createdAt: meeting.createdAt.toISOString(),
      })),
    ];
    if (expenses.length > 0) {
      agenda.push({
        kind: "expenses",
        count: expenses.length,
        totalCents: expenses.reduce((sum, expense) => sum + expense.totalCents, 0),
        supplier: expenses.length === 1 ? expenses[0].supplier : null,
      });
    }

    return NextResponse.json({
      organization: { id: organizationId, name: ctx.organizationName },
      canWrite: canWrite(ctx.role),
      today,
      agenda,
      objectives: { planned, withoutDate: objectives.length - planned.length },
      money: {
        openCents: receivables.openCents,
        openCount: receivables.openCount,
        overdueCents: receivables.overdueCents,
        overdueCount: receivables.overdueCount,
        receivedThisYearCents: receivables.receivedThisYearCents,
      },
      latestDecision: latestDecision
        ? { ...latestDecision, decidedAt: latestDecision.decidedAt.toISOString() }
        : null,
      board: {
        configured: aiConfigured,
        agents: agents.map((agent) => ({ key: agent.key, name: agent.name })),
      },
    } satisfies CockpitData);
  } catch (error) {
    return errorResponse(error);
  }
}
