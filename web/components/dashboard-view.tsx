"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CircleAlert,
  Clock3,
  FilePlus2,
  FileText,
  ReceiptText,
  ScanLine,
  WalletCards,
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
import type { DashboardDTO } from "@/types";

export function DashboardView() {
  const [data, setData] = useState<DashboardDTO | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      setData(await apiFetch<DashboardDTO>("/api/dashboard"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Dashboard laden mislukt");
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
        if (active) setError(reason instanceof Error ? reason.message : "Dashboard laden mislukt");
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
    return <EmptyState icon={CircleAlert} title="Dashboard niet geladen" description={error} action={<Button onClick={load}>Opnieuw proberen</Button>} />;
  }

  return (
    <>
      <PageHeader
        title="Administratie"
        description="Facturen, bonnen en uren in één oogopslag."
        actions={<Button variant="primary" asChild><Link href="/facturen/nieuw"><FilePlus2 />Nieuwe factuur</Link></Button>}
      />
      {!data ? <DashboardSkeleton /> : (
        <div className="grid gap-6">
          {data.activeTimer ? <ActiveTimer timer={data.activeTimer} onStopped={load} /> : null}

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Kerncijfers">
            <KpiCard title="Openstaand" value={formatCurrency(data.openInvoicesCents)} icon={WalletCards} className="bg-brand-600 text-white" mutedClass="text-brand-100" />
            <KpiCard title="Vervallen" value={formatCurrency(data.overdueInvoicesCents)} icon={CircleAlert} className="bg-red-700 text-white" mutedClass="text-red-100" />
            <KpiCard title="Ontvangen dit jaar" value={formatCurrency(data.paidThisYearCents)} icon={FileText} className="bg-brand-100 text-brand-900" mutedClass="text-brand-700" />
            <KpiCard title="Nog te factureren" value={`${data.unbilledHours.toLocaleString("nl-NL", { maximumFractionDigits: 1 })} uur`} icon={Clock3} className="bg-white text-slate-900 ring-1 ring-slate-200" mutedClass="text-slate-500" />
          </section>

          <section className="grid gap-3 sm:grid-cols-3" data-no-print>
            <QuickLink href="/facturen/nieuw" icon={FilePlus2} title="Factuur maken" description="Nieuw concept starten" />
            <QuickLink href="/uitgaven?scan=1" icon={ScanLine} title="Bon scannen" description="Leverancier en bedragen uitlezen" />
            <QuickLink href="/uren?timer=1" icon={Clock3} title="Uren registreren" description="Timer starten of uren invoeren" />
          </section>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Recente activiteit</CardTitle>
              <Button variant="ghost" size="sm" asChild><Link href="/facturen">Alles bekijken<ArrowUpRight /></Link></Button>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Nog geen activiteit. Maak je eerste factuur om te starten.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {activities.map((activity) => (
                    <Link key={`${activity.kind}-${activity.id}`} href={activity.href} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0 hover:bg-slate-50 sm:px-2">
                      <span className="rounded-xl bg-slate-100 p-2.5 text-slate-600">{activity.kind === "invoice" ? <FileText className="size-5" /> : <ReceiptText className="size-5" />}</span>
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

function KpiCard({ title, value, icon: Icon, className, mutedClass }: {
  title: string;
  value: string;
  icon: typeof WalletCards;
  className: string;
  mutedClass: string;
}) {
  return (
    <Card className={`border-0 ${className}`}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2"><p className={`text-xs font-medium sm:text-sm ${mutedClass}`}>{title}</p><Icon className="size-5 opacity-80" /></div>
        <p className="mt-3 text-lg font-bold tracking-tight sm:text-2xl">{value}</p>
      </CardContent>
    </Card>
  );
}

function QuickLink({ href, icon: Icon, title, description }: {
  href: string;
  icon: typeof FilePlus2;
  title: string;
  description: string;
}) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md">
      <span className="rounded-xl bg-brand-50 p-3 text-brand-700 transition group-hover:bg-brand-100"><Icon className="size-5" /></span>
      <span className="flex-1"><span className="block text-sm font-semibold text-slate-900">{title}</span><span className="block text-xs text-slate-500">{description}</span></span>
      <ArrowUpRight className="size-4 text-slate-400" />
    </Link>
  );
}

function DashboardSkeleton() {
  return <div className="grid gap-6"><Skeleton className="h-28" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-28" />)}</div><Skeleton className="h-80" /></div>;
}
