import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/lib/api";
import { derivedStatus, invoiceInclude } from "@/lib/invoices";
import { activeModules, modules } from "@/lib/modules";
import { prisma } from "@/lib/prisma";

/**
 * Geaggregeerde cockpit-data: KPI's uit alle actieve modules plus tellers
 * voor het bedrijfsdossier, documentbeheer en strategie. Alles gescoped op
 * de actieve organisatie.
 */
export async function GET() {
  try {
    const ctx = await requireUser();
    const organizationId = ctx.organizationId;
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [invoices, documentCount, objectiveCounts, decisionCount, legalEntityCount, memberCount] =
      await Promise.all([
        prisma.invoice.findMany({
          where: { organizationId },
          include: invoiceInclude,
          orderBy: { updatedAt: "desc" },
        }),
        prisma.document.count({ where: { organizationId } }),
        prisma.objective.groupBy({
          by: ["status"],
          where: { organizationId },
          _count: { _all: true },
        }),
        prisma.decision.count({ where: { organizationId } }),
        prisma.legalEntity.count({ where: { organizationId } }),
        prisma.membership.count({ where: { organizationId } }),
      ]);

    const facturen = invoices.filter((invoice) => invoice.documentType === "FACTUUR");
    const open = facturen.filter((invoice) =>
      ["VERZONDEN", "TE_LAAT"].includes(derivedStatus(invoice)),
    );
    const overdue = facturen.filter((invoice) => derivedStatus(invoice) === "TE_LAAT");

    const objectivesByStatus: Record<string, number> = { ACTIEF: 0, BEHAALD: 0, GEPARKEERD: 0 };
    for (const group of objectiveCounts) {
      objectivesByStatus[group.status] = group._count._all;
    }

    return NextResponse.json({
      organization: { id: ctx.organizationId, name: ctx.organizationName },
      role: ctx.role,
      kpis: {
        openInvoicesCents: open.reduce((sum, invoice) => sum + invoice.totalCents, 0),
        openInvoicesCount: open.length,
        overdueInvoicesCents: overdue.reduce((sum, invoice) => sum + invoice.totalCents, 0),
        overdueInvoicesCount: overdue.length,
        paidThisYearCents: facturen
          .filter(
            (invoice) =>
              invoice.status === "BETAALD" && invoice.paidAt !== null && invoice.paidAt >= startOfYear,
          )
          .reduce((sum, invoice) => sum + invoice.totalCents, 0),
        documents: documentCount,
        legalEntities: legalEntityCount,
        decisions: decisionCount,
        members: memberCount,
        objectives: objectivesByStatus,
      },
      recentInvoices: invoices.slice(0, 5).map((invoice) => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        status: derivedStatus(invoice),
        totalCents: invoice.totalCents,
        clientName: invoice.client.companyName,
        updatedAt: invoice.updatedAt,
      })),
      modules: modules.map((module) => ({
        id: module.id,
        name: module.name,
        description: module.description,
        domain: module.domain,
        status: module.status,
        routes: module.routes,
      })),
      activeModuleIds: activeModules().map((module) => module.id),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
