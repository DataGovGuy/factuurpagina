"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleAlert,
  Download,
  LoaderCircle,
  Plus,
  Send,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { ClientFormDialog } from "@/components/client-form-dialog";
import { PageHeader } from "@/components/page-header";
import { InvoiceStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client-api";
import { centsToEuros, eurosToCents, formatCurrency, formatDate, toDateInputValue } from "@/lib/format";
import { VAT_CATEGORY_PERCENTAGE } from "@/lib/invoice-rules";
import { calculateTotals } from "@/lib/totals";
import type { ClientDTO, DocumentType, InvoiceDTO, InvoiceStatus, ProfileDTO, TimeEntryDTO, VatCategory } from "@/types";
import { VAT_CATEGORIES, VAT_CATEGORY_LABELS } from "@/types";

type EditableItem = {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
  vatCategory: VatCategory;
};

function emptyItem(): EditableItem {
  return {
    key: crypto.randomUUID(),
    description: "",
    quantity: "1",
    unitPrice: "0,00",
    vatCategory: "STANDARD",
  };
}

function documentLabel(documentType: DocumentType) {
  return documentType === "OFFERTE" ? "Offerte" : documentType === "CREDITNOTA" ? "Creditnota" : "Factuur";
}

function addDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDateInputValue(date);
}

export function InvoiceBuilder({ invoiceId }: { invoiceId?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [invoice, setInvoice] = useState<InvoiceDTO | null>(null);
  const [documentType, setDocumentType] = useState<DocumentType>("FACTUUR");
  const [clientId, setClientId] = useState("");
  const [issueDate, setIssueDate] = useState(() => toDateInputValue());
  const [dueDate, setDueDate] = useState(() => toDateInputValue());
  const [supplyDate, setSupplyDate] = useState("");
  const [creditOfId, setCreditOfId] = useState("");
  const [sentInvoices, setSentInvoices] = useState<InvoiceDTO[]>([]);
  const [notes, setNotes] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [items, setItems] = useState<EditableItem[]>([emptyItem()]);
  const [timeEntryIds, setTimeEntryIds] = useState<string[]>([]);
  const [timeEntriesDirty, setTimeEntriesDirty] = useState(false);
  const [unbilled, setUnbilled] = useState<TimeEntryDTO[]>([]);
  const [clientDialogOpen, setClientDialogOpen] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    async function initialize() {
      try {
        const [clientData, profileData] = await Promise.all([
          apiFetch<ClientDTO[]>("/api/clients"),
          apiFetch<ProfileDTO>("/api/profile"),
        ]);
        setClients(clientData);
        setProfile(profileData);
        if (invoiceId) {
          const data = await apiFetch<InvoiceDTO>(`/api/invoices/${invoiceId}`);
          setInvoice(data);
          setDocumentType(data.documentType);
          setClientId(data.clientId);
          setIssueDate(toDateInputValue(data.issueDate));
          setDueDate(toDateInputValue(data.dueDate));
          setSupplyDate(data.supplyDate ? toDateInputValue(data.supplyDate) : "");
          setCreditOfId(data.creditOfId ?? "");
          setNotes(data.notes);
          setPaymentReference(data.paymentReference);
          setTimeEntryIds(data.timeEntryIds);
          setTimeEntriesDirty(false);
          setWarnings(data.legalWarnings || []);
          setItems(data.items.map((item) => ({
            key: crypto.randomUUID(),
            description: item.description,
            quantity: String(item.quantity),
            unitPrice: centsToEuros(item.unitPriceCents),
            vatCategory: item.vatCategory,
          })));
        } else {
          const params = new URLSearchParams(window.location.search);
          const type = params.get("type");
          if (type === "offerte") setDocumentType("OFFERTE");
          if (type === "creditnota") {
            setDocumentType("CREDITNOTA");
            // Laad verzonden facturen om als originele factuur te kiezen.
            const all = await apiFetch<InvoiceDTO[]>("/api/invoices");
            const sent = all.filter((entry) => entry.documentType === "FACTUUR" && entry.status !== "CONCEPT");
            setSentInvoices(sent);
            const ofId = params.get("of");
            if (ofId) applyCreditOriginal(ofId, sent);
          }
          const today = toDateInputValue();
          setIssueDate(today);
          setDueDate(addDays(today, profileData.paymentTermDays));
          setNotes(profileData.defaultInvoiceTerms);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Factuur laden mislukt");
      } finally {
        setLoading(false);
      }
    }
    void initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  /** Kiest een originele factuur voor een creditnota: klant en regels overnemen (genegeerd). */
  function applyCreditOriginal(originalId: string, list = sentInvoices) {
    const original = list.find((entry) => entry.id === originalId);
    if (!original) return;
    setCreditOfId(original.id);
    setClientId(original.clientId);
    setItems(original.items.map((item) => ({
      key: crypto.randomUUID(),
      description: item.description,
      quantity: String(-Math.abs(item.quantity)),
      unitPrice: centsToEuros(Math.abs(item.unitPriceCents)),
      vatCategory: item.vatCategory,
    })));
    setTimeEntryIds([]);
    setTimeEntriesDirty(false);
  }

  useEffect(() => {
    if (!clientId || loading || documentType !== "FACTUUR") return;
    let active = true;
    apiFetch<TimeEntryDTO[]>(`/api/time-entries?clientId=${encodeURIComponent(clientId)}&isBilled=false`)
      .then((data) => { if (active) setUnbilled(data); })
      .catch(() => { if (active) setUnbilled([]); });
    return () => { active = false; };
  }, [clientId, loading, invoice, documentType]);

  const selectedClient = clients.find((client) => client.id === clientId);
  const totals = useMemo(() => calculateTotals(items.map((item) => ({
    description: item.description,
    quantity: Number(item.quantity.replace(",", ".")) || 0,
    unitPriceCents: eurosToCents(item.unitPrice),
    vatPercentage: VAT_CATEGORY_PERCENTAGE[item.vatCategory],
  }))), [items]);

  const hasReverseCharge = items.some((item) => item.vatCategory === "REVERSE_CHARGE");
  const checks = useMemo(() => [
    { label: "Bedrijfsnaam, adres en KVK", ok: Boolean(profile?.companyName && profile.address && profile.postalCode && profile.city && profile.kvkNumber) },
    { label: "BTW-id (of KOR vrijstelling)", ok: Boolean(profile?.vatId || profile?.korApplied) },
    { label: "Klant en volledig klantadres", ok: Boolean(selectedClient?.companyName && selectedClient.address && selectedClient.postalCode && selectedClient.city) },
    ...(hasReverseCharge ? [{ label: "BTW-nummer klant (verplicht bij verlegging)", ok: Boolean(selectedClient?.vatNumber) }] : []),
    { label: "Factuurdatum en vervaldatum", ok: Boolean(issueDate && dueDate) },
    { label: "Minimaal één regel met omschrijving", ok: items.some((item) => item.description.trim() && Number(item.quantity.replace(",", ".")) !== 0) },
  ], [profile, selectedClient, issueDate, dueDate, items, hasReverseCharge]);

  function updateItem(key: string, field: keyof Omit<EditableItem, "key">, value: string) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, [field]: value } : item));
  }

  function importUnbilled() {
    if (!unbilled.length) return;
    if (items.some((item) => item.description) && !window.confirm("De huidige regels vervangen door de openstaande uren?")) return;
    setItems(unbilled.map((entry) => ({
      key: crypto.randomUUID(),
      description: `${entry.projectName ? `${entry.projectName}: ` : ""}${entry.description} (${formatDate(entry.startTime)})`,
      quantity: String(((entry.durationMinutes || 0) / 60).toFixed(2)),
      unitPrice: centsToEuros(entry.hourlyRateCents),
      vatCategory: "STANDARD",
    })));
    setTimeEntryIds(unbilled.map((entry) => entry.id));
    setTimeEntriesDirty(true);
    toast.success(`${unbilled.length} urenregels geïmporteerd`);
  }

  async function save(status: InvoiceStatus, download = false) {
    if (download && invoice?.status === "BETAALD") {
      window.open(`/api/invoices/${invoice.id}/pdf`, "_blank", "noopener,noreferrer");
      return;
    }
    if (!clientId) {
      toast.error("Selecteer eerst een klant");
      return;
    }
    const normalizedStatus = status === "TE_LAAT" ? "VERZONDEN" : status;
    setSaving(download ? "pdf" : status);
    // Een verzonden document is onveranderlijk: stuur dan alleen de status mee.
    const locked = Boolean(invoice) && (invoice?.status ?? "CONCEPT") !== "CONCEPT";
    const payload = locked
      ? { status: normalizedStatus }
      : {
          clientId,
          documentType,
          issueDate,
          dueDate,
          supplyDate: supplyDate || null,
          creditOfId: documentType === "CREDITNOTA" ? creditOfId : null,
          status: normalizedStatus,
          notes,
          paymentReference,
          items: items.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity.replace(",", ".")) || 0,
            unitPriceCents: eurosToCents(item.unitPrice),
            vatCategory: item.vatCategory,
          })),
          ...(timeEntriesDirty ? { timeEntryIds } : {}),
        };
    try {
      const saved = await apiFetch<InvoiceDTO>(invoice ? `/api/invoices/${invoice.id}` : "/api/invoices", {
        method: invoice ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      setInvoice(saved);
      setWarnings(saved.legalWarnings || []);
      setTimeEntryIds(saved.timeEntryIds);
      setTimeEntriesDirty(false);
      toast.success(normalizedStatus === "VERZONDEN"
        ? `${documentLabel(documentType)} gemarkeerd als verzonden`
        : `${documentLabel(documentType)} opgeslagen`);
      if (download) {
        window.open(`/api/invoices/${saved.id}/pdf`, "_blank", "noopener,noreferrer");
      } else if (!invoice) {
        router.push(`/facturen/${saved.id}`);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Opslaan mislukt", { duration: 7000 });
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return <div className="grid gap-6"><Skeleton className="h-20" /><Skeleton className="h-52" /><Skeleton className="h-96" /></div>;
  }

  const currentStatus = invoice?.status || "CONCEPT";
  const locked = Boolean(invoice) && currentStatus !== "CONCEPT";
  const label = documentLabel(documentType);
  return (
    <>
      <PageHeader
        title={invoice ? `${documentLabel(invoice.documentType)} ${invoice.invoiceNumber}` : `Nieuwe ${label.toLowerCase()}`}
        description="Controleer de gegevens en de live BTW-berekening."
        actions={<><Link href="/facturen"><Button variant="outline"><ArrowLeft />Overzicht</Button></Link>{invoice ? <InvoiceStatusBadge status={invoice.status} /> : null}</>}
      />

      {locked ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Dit document is verzonden en daarom onveranderlijk.</p>
          <p className="mt-1 text-amber-800">
            Inhoudelijke correcties lopen via een creditnota.
            {invoice?.documentType === "FACTUUR" ? (
              <Link href={`/facturen/nieuw?type=creditnota&of=${invoice.id}`} className="ml-1 font-medium underline">Maak een creditnota voor {invoice.invoiceNumber}</Link>
            ) : null}
          </p>
        </div>
      ) : null}

      <fieldset disabled={locked} className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader><CardTitle>Klant en datums</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="client">Klant</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Select id="client" value={clientId} onChange={(event) => { setClientId(event.target.value); setTimeEntryIds([]); setTimeEntriesDirty(false); setUnbilled([]); }} className="flex-1">
                    <option value="">Selecteer een klant…</option>
                    {clients.map((client) => <option key={client.id} value={client.id}>{client.companyName}</option>)}
                  </Select>
                  <Button type="button" variant="outline" onClick={() => setClientDialogOpen(true)}><UserPlus />Nieuwe klant</Button>
                </div>
              </div>
              <div className="grid gap-2 sm:col-span-2"><Label htmlFor="documentType">Documenttype</Label><Select id="documentType" disabled={Boolean(invoice)} value={documentType} onChange={(event) => { setDocumentType(event.target.value as DocumentType); setTimeEntryIds([]); setTimeEntriesDirty(false); }}><option value="FACTUUR">Factuur</option><option value="OFFERTE">Offerte</option><option value="CREDITNOTA">Creditnota</option></Select></div>
              {documentType === "CREDITNOTA" && !invoice ? (
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="creditOf">Originele factuur</Label>
                  <Select id="creditOf" value={creditOfId} onChange={(event) => applyCreditOriginal(event.target.value)}>
                    <option value="">Selecteer de factuur om te crediteren…</option>
                    {sentInvoices.map((entry) => <option key={entry.id} value={entry.id}>{entry.invoiceNumber} — {entry.client?.companyName ?? ""} ({formatCurrency(entry.totalCents)})</option>)}
                  </Select>
                  <p className="text-xs text-slate-500">Bij keuze worden klant en regels overgenomen met negatieve aantallen.</p>
                </div>
              ) : null}
              <div className="grid gap-2"><Label htmlFor="issueDate">{documentType === "OFFERTE" ? "Offertedatum" : documentType === "CREDITNOTA" ? "Creditnotadatum" : "Factuurdatum"}</Label><Input id="issueDate" type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} required /></div>
              <div className="grid gap-2"><Label htmlFor="dueDate">{documentType === "OFFERTE" ? "Geldig tot" : "Vervaldatum"}</Label><Input id="dueDate" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required /></div>
              {documentType !== "OFFERTE" ? (
                <div className="grid gap-2 sm:col-span-2"><Label htmlFor="supplyDate">Leverdatum (optioneel, verplicht te vermelden als hij afwijkt)</Label><Input id="supplyDate" type="date" value={supplyDate} onChange={(event) => setSupplyDate(event.target.value)} /></div>
              ) : null}
              {unbilled.length > 0 && documentType === "FACTUUR" ? (
                <div className="flex flex-col gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="text-sm font-medium text-brand-950">{unbilled.length} niet-gefactureerde urenregistraties</p><p className="text-xs text-brand-700">Importeer ze direct als factuurregels.</p></div>
                  <Button type="button" variant="outline" onClick={importUnbilled}><Plus />Uren importeren</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>Factuurregels</CardTitle><Button type="button" variant="outline" size="sm" onClick={() => setItems((current) => [...current, emptyItem()])}><Plus />Regel</Button></CardHeader>
            <CardContent>
              <div className="mb-2 hidden grid-cols-12 gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 sm:grid">
                <span className="col-span-5">Omschrijving</span><span className="col-span-2 text-right">Aantal</span><span className="col-span-2 text-right">Prijs excl.</span><span className="col-span-2 text-right">BTW</span><span className="col-span-1" />
              </div>
              <div className="grid gap-3">
                {items.map((item, index) => {
                  const lineTotal = Math.round((Number(item.quantity.replace(",", ".")) || 0) * eurosToCents(item.unitPrice));
                  return (
                    <div key={item.key} className="grid grid-cols-12 items-end gap-2 rounded-xl border border-slate-200 p-3 sm:border-0 sm:p-0">
                      <div className="col-span-12 grid gap-1 sm:col-span-5"><Label className="sm:sr-only">Omschrijving</Label><Input value={item.description} onChange={(event) => updateItem(item.key, "description", event.target.value)} placeholder="Bijv. advieswerkzaamheden" /></div>
                      <div className="col-span-4 grid gap-1 sm:col-span-2"><Label className="text-xs sm:sr-only">Aantal</Label><Input type="number" min={documentType === "CREDITNOTA" ? undefined : "0"} step="0.25" value={item.quantity} onChange={(event) => updateItem(item.key, "quantity", event.target.value)} className="text-right" /></div>
                      <div className="col-span-4 grid gap-1 sm:col-span-2"><Label className="text-xs sm:sr-only">Prijs excl.</Label><Input type="number" min={documentType === "CREDITNOTA" ? undefined : "0"} step="0.01" value={item.unitPrice} onChange={(event) => updateItem(item.key, "unitPrice", event.target.value)} className="text-right" /></div>
                      <div className="col-span-3 grid gap-1 sm:col-span-2"><Label className="text-xs sm:sr-only">BTW</Label><Select value={item.vatCategory} onChange={(event) => updateItem(item.key, "vatCategory", event.target.value)} className="text-right">{VAT_CATEGORIES.map((category) => <option key={category} value={category}>{VAT_CATEGORY_LABELS[category]}</option>)}</Select></div>
                      <div className="col-span-1 flex justify-end"><Button type="button" variant="ghost" size="icon" onClick={() => setItems((current) => current.length === 1 ? current : current.filter((entry) => entry.key !== item.key))} disabled={items.length === 1} aria-label={`Regel ${index + 1} verwijderen`}><Trash2 /></Button></div>
                      <div className="col-span-12 text-right text-sm font-medium text-slate-700 sm:hidden">{formatCurrency(lineTotal)}</div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Notities en betaling</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid gap-2"><Label htmlFor="reference">Betalingskenmerk</Label><Input id="reference" value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Wordt anders het factuurnummer" /></div>
              <div className="grid gap-2"><Label htmlFor="notes">Factuurvoorwaarden / notities</Label><Textarea id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:sticky lg:top-6">
          <Card>
            <CardHeader><CardTitle>Samenvatting</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Subtotaal</span><span className="font-medium">{formatCurrency(totals.subtotalCents)}</span></div>
              {totals.vatBreakdown.map((entry) => <div key={entry.rate} className="flex justify-between"><span className="text-slate-500">BTW {entry.rate}%</span><span>{formatCurrency(entry.amountCents)}</span></div>)}
              {hasReverseCharge ? <div className="flex justify-between text-xs text-slate-500"><span>BTW verlegd</span><span>afnemer is verschuldigd</span></div> : null}
              {items.some((item) => item.vatCategory === "EXEMPT") ? <div className="flex justify-between text-xs text-slate-500"><span>Vrijgesteld van btw</span><span /></div> : null}
              <div className="mt-2 flex justify-between border-t border-slate-200 pt-4 text-lg font-bold text-slate-950"><span>Totaal</span><span>{formatCurrency(totals.totalCents)}</span></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>NL factuurcontrole</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              {checks.map((check) => <div key={check.label} className="flex items-start gap-2 text-sm">{check.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-orange-500" />}<span className={check.ok ? "text-slate-700" : "text-slate-500"}>{check.label}</span></div>)}
              {warnings.length > 0 ? <div className="rounded-lg bg-orange-50 p-3 text-xs leading-relaxed text-orange-800">{warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
              <p className="text-xs leading-relaxed text-slate-500">Het unieke oplopende documentnummer wordt bij het opslaan automatisch toegewezen en gecontroleerd.</p>
            </CardContent>
          </Card>
        </div>
      </fieldset>

      <div className="sticky bottom-24 lg:bottom-6 z-20 mt-6 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur sm:flex-row sm:justify-end" data-no-print>
        {!locked ? (
          <Button variant="outline" onClick={() => save(invoice ? currentStatus : "CONCEPT")} disabled={saving !== null || currentStatus === "BETAALD"}>{saving === (invoice ? currentStatus : "CONCEPT") ? <LoaderCircle className="animate-spin" /> : <Check />}{invoice ? "Wijzigingen opslaan" : "Opslaan als concept"}</Button>
        ) : null}
        {currentStatus === "BETAALD" ? <span className="mr-auto self-center text-sm text-slate-500">Betaalde facturen zijn vergrendeld.</span> : null}
        <Button variant="outline" onClick={() => save(currentStatus, true)} disabled={saving !== null}>{saving === "pdf" ? <LoaderCircle className="animate-spin" /> : <Download />}Download PDF</Button>
        {currentStatus === "CONCEPT" ? <Button variant="primary" onClick={() => save("VERZONDEN")} disabled={saving !== null}>{saving === "VERZONDEN" ? <LoaderCircle className="animate-spin" /> : <Send />}Markeer als verzonden</Button> : null}
        {documentType !== "OFFERTE" && ["VERZONDEN", "TE_LAAT"].includes(currentStatus) ? <Button variant="primary" onClick={() => save("BETAALD")} disabled={saving !== null}><Check />{documentType === "CREDITNOTA" ? "Markeer als verrekend" : "Markeer als betaald"}</Button> : null}
      </div>

      <ClientFormDialog
        open={clientDialogOpen}
        onOpenChange={setClientDialogOpen}
        onSaved={(client) => {
          setClients((current) => [...current.filter((entry) => entry.id !== client.id), client].sort((a, b) => a.companyName.localeCompare(b.companyName)));
          setClientId(client.id);
          setClientDialogOpen(false);
        }}
      />
    </>
  );
}
