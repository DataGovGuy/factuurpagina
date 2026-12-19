"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Download, FilePlus2, FileText, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { InvoiceStatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InvoiceDTO, InvoiceStatus } from "@/types";

const tabs: { value: "ALLES" | InvoiceStatus; label: string }[] = [
  { value: "ALLES", label: "Alles" },
  { value: "CONCEPT", label: "Concept" },
  { value: "VERZONDEN", label: "Verzonden" },
  { value: "TE_LAAT", label: "Te laat" },
  { value: "BETAALD", label: "Betaald" },
];

export function InvoicesView() {
  const [tab, setTab] = useState<"ALLES" | InvoiceStatus>("ALLES");
  const [invoices, setInvoices] = useState<InvoiceDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const suffix = tab === "ALLES" ? "" : `?status=${tab}`;
      setInvoices(await apiFetch<InvoiceDTO[]>(`/api/invoices${suffix}`));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Facturen laden mislukt");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const suffix = tab === "ALLES" ? "" : `?status=${tab}`;
        const data = await apiFetch<InvoiceDTO[]>(`/api/invoices${suffix}`);
        if (active) setInvoices(data);
      } catch (error) {
        if (active) toast.error(error instanceof Error ? error.message : "Facturen laden mislukt");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialLoad();
    return () => { active = false; };
  }, [tab]);

  const filtered = useMemo(() => invoices.filter((invoice) =>
    `${invoice.invoiceNumber} ${invoice.client?.companyName || ""}`.toLowerCase().includes(query.toLowerCase()),
  ), [invoices, query]);

  async function remove(invoice: InvoiceDTO) {
    if (!window.confirm(`Concept ${invoice.invoiceNumber} definitief verwijderen?`)) return;
    try {
      await apiFetch(`/api/invoices/${invoice.id}`, { method: "DELETE" });
      toast.success("Concept verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  async function markPaid(invoice: InvoiceDTO) {
    try {
      await apiFetch(`/api/invoices/${invoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "BETAALD" }),
      });
      toast.success(`${invoice.invoiceNumber} gemarkeerd als betaald`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bijwerken mislukt");
    }
  }

  return (
    <>
      <PageHeader title="Facturen & offertes" description="Beheer concepten, verzonden documenten en betalingen." actions={<><Button variant="outline" asChild><Link href="/facturen/nieuw?type=offerte"><FilePlus2 />Offerte</Link></Button><Button variant="primary" asChild><Link href="/facturen/nieuw"><FilePlus2 />Factuur</Link></Button></>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between" data-no-print>
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1">
          {tabs.map((item) => <button key={item.value} type="button" onClick={() => { if (item.value !== tab) { setLoading(true); setTab(item.value); } }} className={cn("whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition", tab === item.value ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-950")}>{item.label}</button>)}
        </div>
        <div className="relative lg:w-72"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Zoek nummer of klant…" className="pl-9" /></div>
      </div>

      {loading ? <div className="grid gap-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-24" />)}</div> : filtered.length === 0 ? (
        <EmptyState icon={FileText} title={query ? "Geen facturen gevonden" : "Nog geen facturen in dit overzicht"} description={query ? "Probeer een andere zoekterm." : "Start een nieuw concept om je eerste factuur te maken."} action={!query ? <Button variant="primary" asChild><Link href="/facturen/nieuw">Factuur maken</Link></Button> : undefined} />
      ) : (
        <div className="grid gap-3">
          {filtered.map((invoice) => (
            <Card key={invoice.id} className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-center">
                <Link href={`/facturen/${invoice.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <span className="hidden rounded-xl bg-slate-100 p-3 text-slate-600 sm:block"><FileText className="size-5" /></span>
                  <span className="min-w-0"><span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-slate-950">{invoice.invoiceNumber}</span>{invoice.documentType === "OFFERTE" ? <Badge variant="outline">Offerte</Badge> : invoice.documentType === "CREDITNOTA" ? <Badge variant="outline">Creditnota</Badge> : null}<InvoiceStatusBadge status={invoice.status} /></span><span className="mt-1 block truncate text-sm text-slate-500">{invoice.client?.companyName} · {formatDate(invoice.issueDate)}</span></span>
                </Link>
                <div className="flex items-center justify-between gap-4 md:justify-end">
                  <div className="md:text-right"><div className="font-semibold text-slate-950">{formatCurrency(invoice.totalCents)}</div><div className="text-xs text-slate-500">Vervalt {formatDate(invoice.dueDate)}</div></div>
                  <div className="flex items-center gap-1" data-no-print>
                    {invoice.documentType !== "OFFERTE" && ["VERZONDEN", "TE_LAAT"].includes(invoice.status) ? <Button variant="ghost" size="icon" onClick={() => markPaid(invoice)} title={invoice.documentType === "CREDITNOTA" ? "Markeer als verrekend" : "Markeer als betaald"}><Check /></Button> : null}
                    <Button variant="ghost" size="icon" asChild title="Download PDF"><a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer"><Download /></a></Button>
                    <Button variant="ghost" size="icon" asChild title="Bewerken"><Link href={`/facturen/${invoice.id}`}><Pencil /></Link></Button>
                    {invoice.status === "CONCEPT" ? <Button variant="ghost" size="icon" onClick={() => remove(invoice)} title="Verwijderen" className="text-red-600 hover:bg-red-50"><Trash2 /></Button> : null}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-slate-500" data-no-print>{filtered.length} documenten in deze weergave</p>
    </>
  );
}
