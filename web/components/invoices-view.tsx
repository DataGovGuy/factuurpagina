"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Download, FileText, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { InvoiceStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/client-api";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DocumentType, InvoiceDTO, InvoiceStatus } from "@/types";

const tabs: { value: "ALLES" | InvoiceStatus; label: string }[] = [
  { value: "ALLES", label: "Alles" },
  { value: "CONCEPT", label: "Concept" },
  { value: "VERZONDEN", label: "Verzonden" },
  { value: "TE_LAAT", label: "Te laat" },
  { value: "BETAALD", label: "Betaald" },
];

const documentLabels: Record<DocumentType, string> = {
  FACTUUR: "Factuur",
  OFFERTE: "Offerte",
  CREDITNOTA: "Creditnota",
};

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
      <PageHeader title="Facturen en offertes" actions={<><Button variant="outline" asChild><Link href="/facturen/nieuw?type=offerte">Nieuwe offerte</Link></Button><Button variant="primary" asChild><Link href="/facturen/nieuw">Nieuwe factuur</Link></Button></>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between" data-no-print>
        <div role="group" aria-label="Filter op status" className="flex gap-5 overflow-x-auto">
          {tabs.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={tab === item.value}
              onClick={() => { if (item.value !== tab) { setLoading(true); setTab(item.value); } }}
              className={cn(
                "min-h-11 whitespace-nowrap border-b-2 text-sm transition-colors",
                tab === item.value ? "border-brand-600 font-semibold text-slate-950" : "border-transparent text-slate-500 hover:text-slate-950",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="relative lg:w-72"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Zoek op nummer of relatie" placeholder="Zoek op nummer of relatie" className="pl-9" /></div>
      </div>

      {loading ? <div className="grid gap-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-24" />)}</div> : filtered.length === 0 ? (
        <EmptyState icon={FileText} title={query ? "Geen facturen gevonden" : "Nog geen facturen in dit overzicht"} description={query ? "Probeer een andere zoekterm." : "Start een nieuw concept om je eerste factuur te maken."} action={!query ? <Button variant="primary" asChild><Link href="/facturen/nieuw">Factuur maken</Link></Button> : undefined} />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Nummer</th>
                  <th scope="col" className="px-3 py-3 font-medium">Relatie</th>
                  <th scope="col" className="hidden px-3 py-3 font-medium xl:table-cell">Datum</th>
                  <th scope="col" className="px-3 py-3 font-medium">Vervaldatum</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Bedrag</th>
                  <th scope="col" className="w-0 py-3 pr-2" data-no-print><span className="sr-only">Acties</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((invoice) => (
                  <tr key={invoice.id} className="border-t border-slate-200 hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3">
                      <Link href={`/facturen/${invoice.id}`} className="font-semibold text-brand-600 underline-offset-4 hover:underline">{invoice.invoiceNumber}</Link>
                      <span className="block text-slate-500">{documentLabels[invoice.documentType]}</span>
                    </td>
                    <td className="px-3 py-3">{invoice.client?.companyName}</td>
                    <td className="hidden whitespace-nowrap px-3 py-3 xl:table-cell">{formatDate(invoice.issueDate)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{formatDate(invoice.dueDate)}</td>
                    <td className="px-3 py-3"><InvoiceStatusBadge status={invoice.status} /></td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">{formatCurrency(invoice.totalCents)}</td>
                    <td className="py-2 pr-2" data-no-print><InvoiceActions invoice={invoice} onPaid={markPaid} onRemove={remove} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white md:hidden">
            {filtered.map((invoice) => (
              <li key={invoice.id} className="p-4">
                <Link href={`/facturen/${invoice.id}`} className="flex items-start justify-between gap-4">
                  <span className="min-w-0">
                    <span className="block font-semibold text-brand-600">{invoice.invoiceNumber}</span>
                    <span className="block truncate text-sm">{invoice.client?.companyName}</span>
                    <span className="block text-sm text-slate-500">{documentLabels[invoice.documentType]}, {invoice.documentType === "CREDITNOTA" ? formatDate(invoice.issueDate) : `${invoice.documentType === "OFFERTE" ? "geldig tot" : "vervalt"} ${formatDate(invoice.dueDate)}`}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="mb-1 block font-semibold">{formatCurrency(invoice.totalCents)}</span>
                    <InvoiceStatusBadge status={invoice.status} />
                  </span>
                </Link>
                <div className="-mb-2 mt-1" data-no-print><InvoiceActions invoice={invoice} onPaid={markPaid} onRemove={remove} /></div>
              </li>
            ))}
          </ul>
        </>
      )}
      {!loading && filtered.length > 0 ? <p className="mt-4 text-sm text-slate-500" data-no-print>{filtered.length} {filtered.length === 1 ? "document" : "documenten"}</p> : null}
    </>
  );
}

function InvoiceActions({ invoice, onPaid, onRemove }: {
  invoice: InvoiceDTO;
  onPaid: (invoice: InvoiceDTO) => void;
  onRemove: (invoice: InvoiceDTO) => void;
}) {
  const settleLabel = invoice.documentType === "CREDITNOTA" ? "Markeer als verrekend" : "Markeer als betaald";
  const canSettle = invoice.documentType !== "OFFERTE" && ["VERZONDEN", "TE_LAAT"].includes(invoice.status);
  return (
    <div className="flex items-center justify-end gap-1">
      {canSettle ? (
        <Button variant="ghost" size="icon" onClick={() => onPaid(invoice)} title={settleLabel} aria-label={`${invoice.invoiceNumber}: ${settleLabel.toLowerCase()}`}><Check /></Button>
      ) : null}
      <Button variant="ghost" size="icon" asChild title="Download PDF">
        <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" aria-label={`${invoice.invoiceNumber}: download PDF`}><Download /></a>
      </Button>
      <Button variant="ghost" size="icon" asChild title="Openen">
        <Link href={`/facturen/${invoice.id}`} aria-label={`${invoice.invoiceNumber}: openen`}><Pencil /></Link>
      </Button>
      {invoice.status === "CONCEPT" ? (
        <Button variant="ghost" size="icon" onClick={() => onRemove(invoice)} title="Verwijderen" aria-label={`${invoice.invoiceNumber}: verwijderen`} className="text-red-600 hover:bg-red-50"><Trash2 /></Button>
      ) : null}
    </div>
  );
}
