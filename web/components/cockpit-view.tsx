"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  FileText,
  FolderOpen,
  Gauge,
  LoaderCircle,
  Target,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/format";

type CockpitData = {
  organization: { id: string; name: string };
  role: string;
  kpis: {
    openInvoicesCents: number;
    openInvoicesCount: number;
    overdueInvoicesCents: number;
    overdueInvoicesCount: number;
    paidThisYearCents: number;
    documents: number;
    legalEntities: number;
    decisions: number;
    members: number;
    objectives: Record<string, number>;
  };
  recentInvoices: {
    id: string;
    invoiceNumber: string;
    status: string;
    totalCents: number;
    clientName: string;
    updatedAt: string;
  }[];
  modules: {
    id: string;
    name: string;
    description: string;
    domain: string;
    status: "active" | "planned";
    routes: string[];
  }[];
};

const statusLabel: Record<string, string> = {
  CONCEPT: "Concept",
  VERZONDEN: "Verzonden",
  BETAALD: "Betaald",
  TE_LAAT: "Te laat",
};

export function CockpitView() {
  const [data, setData] = useState<CockpitData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<CockpitData>("/api/cockpit")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Laden mislukt");
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-slate-500">
        <LoaderCircle className="size-4 animate-spin" /> Cockpit laden…
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CEO Cockpit"
        description={`${data.organization.name} · centrale stuurinformation uit alle modules`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Openstaande facturen"
          value={formatCurrency(kpis.openInvoicesCents)}
          hint={`${kpis.openInvoicesCount} facturen`}
          href="/facturen"
          icon={<FileText className="size-5" />}
          tone="sky"
        />
        <KpiCard
          title="Vervallen facturen"
          value={formatCurrency(kpis.overdueInvoicesCents)}
          hint={`${kpis.overdueInvoicesCount} facturen`}
          href="/facturen"
          icon={<FileText className="size-5" />}
          tone="red"
        />
        <KpiCard
          title="Betaald dit jaar"
          value={formatCurrency(kpis.paidThisYearCents)}
          hint="Omzet dit kalenderjaar"
          href="/facturen"
          icon={<Gauge className="size-5" />}
          tone="green"
        />
        <KpiCard
          title="Actieve doelen"
          value={String(kpis.objectives.ACTIEF ?? 0)}
          hint={`${kpis.decisions} besluiten geregistreerd`}
          href="/strategie"
          icon={<Target className="size-5" />}
          tone="slate"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Modules</CardTitle>
            <CardDescription>Alle modules van het platform, met status</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {data.modules.map((module) => {
              const href = module.routes[0] ?? "/";
              const inner = (
                <div className="flex h-full flex-col gap-2 rounded-xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">{module.name}</span>
                    <Badge variant={module.status === "active" ? "blue" : "outline"}>
                      {module.status === "active" ? "Actief" : "Gepland"}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-500">{module.description}</p>
                  <span className="mt-auto flex items-center gap-1 text-xs font-medium text-brand-700">
                    Open module <ArrowRight className="size-3" />
                  </span>
                </div>
              );
              return module.status === "active" ? (
                <Link key={module.id} href={href}>
                  {inner}
                </Link>
              ) : (
                <div key={module.id} className="opacity-60" title="Deze module is nog in ontwikkeling">
                  {inner}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dossier & team</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <MiniStat icon={<Building2 className="size-4" />} label="Juridische entiteiten" value={kpis.legalEntities} href="/dossier" />
              <MiniStat icon={<FolderOpen className="size-4" />} label="Documenten" value={kpis.documents} href="/documenten" />
              <MiniStat icon={<Users className="size-4" />} label="Teamleden" value={kpis.members} href="/organisatie" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent bijgewerkt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data.recentInvoices.length === 0 ? (
                <p className="text-slate-500">Nog geen facturen.</p>
              ) : (
                data.recentInvoices.map((invoice) => (
                  <Link
                    key={invoice.id}
                    href="/facturen"
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-900">{invoice.invoiceNumber}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {invoice.clientName} · {formatDate(invoice.updatedAt)}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-medium text-slate-900">{formatCurrency(invoice.totalCents)}</span>
                      <span className="block text-xs text-slate-500">{statusLabel[invoice.status] ?? invoice.status}</span>
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, hint, href, icon, tone }: {
  title: string;
  value: string;
  hint: string;
  href: string;
  icon: React.ReactNode;
  tone: "sky" | "red" | "green" | "slate";
}) {
  const tones: Record<string, string> = {
    sky: "bg-brand-50 text-brand-700",
    red: "bg-red-50 text-red-700",
    green: "bg-emerald-50 text-emerald-700",
    slate: "bg-slate-100 text-slate-700",
  };
  return (
    <Link href={href}>
      <Card className="h-full transition hover:border-brand-300">
        <CardContent className="flex items-start gap-3 p-4">
          <span className={`rounded-xl p-2.5 ${tones[tone]}`}>{icon}</span>
          <span className="min-w-0">
            <span className="block text-xs font-medium uppercase tracking-wide text-slate-500">{title}</span>
            <span className="block truncate text-xl font-bold text-slate-950">{value}</span>
            <span className="block text-xs text-slate-500">{hint}</span>
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}

function MiniStat({ icon, label, value, href }: {
  icon: React.ReactNode;
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link href={href} className="flex items-center justify-between rounded-lg px-2 py-1.5 transition hover:bg-slate-50">
      <span className="flex items-center gap-2 text-slate-600">
        {icon}
        {label}
      </span>
      <span className="font-semibold text-slate-900">{value}</span>
    </Link>
  );
}
