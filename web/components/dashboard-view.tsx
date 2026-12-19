"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CircleAlert,
  Clock3,
  FileText,
  ReceiptText,
  ScanLine,
} from "lucide-react";
import { ActiveTimer } from "@/components/active-timer";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ExpenseStatusBadge, InvoiceStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DashboardDTO } from "@/types";

export function DashboardView() {
  const [data, setData] = useState<DashboardDTO | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      setData(await apiFetch<DashboardDTO>("/api/dashboard"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Administratie laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const result = await apiFetch<DashboardDTO>("/api/dashboard");
        if (active) {
          setError("");
          setData(result);
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Administratie laden mislukt");
      }
    }
    void initialLoad();
    return () => { active = false; };
  }, []);

  const activities = useMemo(() => {
    if (!data) return [];
    return [
      ...data.recentInvoices.map((invoice) => ({
        id: invoice.id,
        kind: "invoice" as const,
        title: invoice.invoiceNumber,
        subtitle: invoice.client?.companyName || "Factuur",
        amount: invoice.totalCents,
        date: invoice.updatedAt,
        href: `/facturen/${invoice.id}`,
        status: invoice.status,
      })),
      ...data.recentExpenses.map((expense) => ({
        id: expense.id,
        kind: "expense" as const,
        title: expense.supplier,
        subtitle: expense.category,
        amount: expense.totalCents,
        date: expense.updatedAt,
        href: "/uitgaven",
        status: expense.status,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  }, [data]);

  if (error) {
    return <EmptyState icon={CircleAlert} title="Administratie niet geladen" description={error} action={<Button onClick={load}>Opnieuw proberen</Button>} />;
  }

  return (
    <>
      <PageHeader
        title="Administratie"
        description="Facturen, bonnen en uren in één oogopslag."
        actions={<Button variant="primary" asChild><Link href="/facturen/nieuw">Nieuwe factuur</Link></Button>}
      />
      {!data ? <DashboardSkeleton /> : (
        <div className="grid grid-cols-1 gap-6">
          {data.activeTimer ? <ActiveTimer timer={data.activeTimer} onStopped={load} /> : null}

          <section aria-label="Kerncijfers" className="rounded-lg border border-slate-200 bg-white p-5">
            <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              <Figure label="Openstaand" value={formatCurrency(data.openInvoicesCents)} />
              <Figure label="Waarvan te laat" value={formatCurrency(data.overdueInvoicesCents)} late={data.overdueInvoicesCents > 0} />
              <Figure label="Ontvangen dit jaar" value={formatCurrency(data.paidThisYearCents)} />
              <Figure label="Nog te factureren" value={`${data.unbilledHours.toLocaleString("nl-NL", { maximumFractionDigits: 1 })} uur`} />
            </dl>
            <p className="mt-4 text-sm text-slate-500">Bedragen zijn inclusief btw en na aftrek van creditnota’s.</p>
          </section>

          <div className="flex flex-wrap gap-2" data-no-print>
            <Button variant="outline" asChild><Link href="/uitgaven?scan=1"><ScanLine />Bon scannen</Link></Button>
            <Button variant="outline" asChild><Link href="/uren?timer=1"><Clock3 />Uren registreren</Link></Button>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Recente activiteit</CardTitle>
              <Button variant="ghost" size="sm" asChild><Link href="/facturen">Alles bekijken<ArrowUpRight /></Link></Button>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Nog geen activiteit. Maak je eerste factuur om te starten.</p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {activities.map((activity) => (
                    <Link key={`${activity.kind}-${activity.id}`} href={activity.href} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0 hover:bg-slate-50 sm:px-2">
                      <span className="rounded-lg bg-slate-100 p-2.5 text-slate-600">{activity.kind === "invoice" ? <FileText className="size-5" /> : <ReceiptText className="size-5" />}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium text-slate-900">{activity.title}</span><span className="block truncate text-sm text-slate-500">{activity.subtitle} · {formatDate(activity.date)}</span></span>
                      <span className="hidden sm:block">{activity.kind === "invoice" ? <InvoiceStatusBadge status={activity.status as DashboardDTO["recentInvoices"][number]["status"]} /> : <ExpenseStatusBadge status={activity.status as DashboardDTO["recentExpenses"][number]["status"]} />}</span>
                      <span className="text-right text-sm font-semibold text-slate-900">{formatCurrency(activity.amount)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

function Figure({ label, value, late = false }: { label: string; value: string; late?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className={cn("mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl", late ? "text-red-700" : "text-slate-900")}>{value}</dd>
    </div>
  );
}

function DashboardSkeleton() {
  return <div className="grid gap-6"><Skeleton className="h-28" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-28" />)}</div><Skeleton className="h-80" /></div>;
}
