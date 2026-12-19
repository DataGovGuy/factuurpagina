"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Ban, Camera, Check, FileText, LoaderCircle, Pencil, ReceiptText, ScanLine, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ExpenseStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client-api";
import { expenseCategories } from "@/lib/constants";
import { canDeleteExpense, isExpenseLocked } from "@/lib/expense-rules";
import { centsToEuros, eurosToCents, formatCurrency, formatDate, toDateInputValue } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ExpenseDTO, ExpenseStatus } from "@/types";

type OcrResult = {
  supplier: string;
  date: string;
  totalCents: number;
  amountExclCents: number;
  vatAmountCents: number;
  category: string;
  receiptImageUrl: string;
  provider: string;
};

type ExpenseForm = {
  id?: string;
  supplier: string;
  date: string;
  amountExcl: string;
  vatAmount: string;
  category: string;
  status: ExpenseStatus;
  /** De bon is al verwerkt of vervallen: alleen de notities zijn aan te passen. */
  locked: boolean;
  notes: string;
  receiptImageUrl: string | null;
};

function emptyForm(): ExpenseForm {
  return {
    supplier: "",
    date: toDateInputValue(),
    amountExcl: "0,00",
    vatAmount: "0,00",
    category: "Algemeen",
    status: "TE_CONTROLEREN",
    locked: false,
    notes: "",
    receiptImageUrl: null,
  };
}

const lockWarning = "Na verwerken liggen de gegevens van deze bon vast en kan hij niet meer worden verwijderd. Verwerken?";

export function ExpensesView() {
  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [form, setForm] = useState<ExpenseForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setExpenses(await apiFetch<ExpenseDTO[]>("/api/expenses"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Uitgaven laden mislukt");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const data = await apiFetch<ExpenseDTO[]>("/api/expenses");
        if (active) setExpenses(data);
      } catch (error) {
        if (active) toast.error(error instanceof Error ? error.message : "Uitgaven laden mislukt");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialLoad();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!loading && new URLSearchParams(window.location.search).get("scan") === "1") {
      fileRef.current?.focus();
    }
  }, [loading]);

  function update<K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function scan(file: File | undefined) {
    if (!file) return;
    setScanning(true);
    const body = new FormData();
    body.append("file", file);
    try {
      const result = await apiFetch<OcrResult>("/api/ocr", { method: "POST", body });
      const exclCents = result.totalCents > 0
        ? Math.max(0, result.totalCents - result.vatAmountCents)
        : result.amountExclCents;
      setForm((current) => ({
        ...current,
        supplier: result.supplier,
        date: result.date || current.date,
        amountExcl: centsToEuros(exclCents),
        vatAmount: centsToEuros(result.vatAmountCents),
        category: result.category || current.category,
        receiptImageUrl: result.receiptImageUrl,
        status: "TE_CONTROLEREN",
      }));
      toast.success("Gegevens ingevuld — controleer ze voordat je opslaat", { duration: 6000 });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Scannen mislukt", { duration: 7000 });
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form.locked && form.status === "VERWERKT" && !window.confirm(lockWarning)) return;
    setSaving(true);
    const payload = form.locked ? { notes: form.notes } : {
      supplier: form.supplier,
      date: form.date,
      amountExclCents: eurosToCents(form.amountExcl),
      vatAmountCents: eurosToCents(form.vatAmount),
      category: form.category,
      status: form.status,
      notes: form.notes,
      receiptImageUrl: form.receiptImageUrl,
    };
    try {
      await apiFetch(form.id ? `/api/expenses/${form.id}` : "/api/expenses", {
        method: form.id ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      toast.success("Uitgave opgeslagen");
      setForm(emptyForm());
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  }

  function edit(expense: ExpenseDTO) {
    setForm({
      id: expense.id,
      supplier: expense.supplier,
      date: toDateInputValue(expense.date),
      amountExcl: centsToEuros(expense.amountExclCents),
      vatAmount: centsToEuros(expense.vatAmountCents),
      category: expense.category,
      status: expense.status,
      locked: isExpenseLocked(expense.status),
      notes: expense.notes,
      receiptImageUrl: expense.receiptImageUrl,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function markProcessed(expense: ExpenseDTO) {
    if (!window.confirm(lockWarning)) return;
    try {
      await apiFetch(`/api/expenses/${expense.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "VERWERKT" }),
      });
      toast.success("Uitgave gemarkeerd als verwerkt");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bijwerken mislukt");
    }
  }

  async function voidExpense(expense: ExpenseDTO) {
    if (!window.confirm(`Bon van ${expense.supplier} vervallen verklaren? Hij blijft zichtbaar en dit is niet terug te draaien.`)) return;
    try {
      await apiFetch(`/api/expenses/${expense.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "VERVALLEN" }),
      });
      toast.success("Bon vervallen verklaard");
      if (form.id === expense.id) setForm(emptyForm());
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bijwerken mislukt");
    }
  }

  async function remove(expense: ExpenseDTO) {
    if (!window.confirm("Deze uitgave verwijderen?")) return;
    try {
      await apiFetch(`/api/expenses/${expense.id}`, { method: "DELETE" });
      toast.success("Uitgave verwijderd");
      if (form.id === expense.id) setForm(emptyForm());
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  const total = eurosToCents(form.amountExcl) + eurosToCents(form.vatAmount);
  return (
    <>
      <PageHeader title="Bonnen en uitgaven" description="Scan bonnen, controleer de gegevens en houd je administratie bij." />
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="lg:sticky lg:top-6">
          <CardHeader><CardTitle>{form.locked ? "Vastgelegde bon" : form.id ? "Uitgave bewerken" : "Bon scannen of uploaden"}</CardTitle></CardHeader>
          <CardContent>
            {form.locked ? (
              <p className="text-sm text-slate-600">
                {form.status === "VERVALLEN"
                  ? "Deze bon is vervallen verklaard en blijft bewaard."
                  : "Deze bon is verwerkt en ligt vast. Klopt er iets niet? Verklaar hem vervallen en voer hem opnieuw in."}
              </p>
            ) : (
              <>
                <input ref={fileRef} id="receipt" type="file" accept="image/*,application/pdf" capture="environment" onChange={(event) => void scan(event.target.files?.[0])} className="sr-only" disabled={scanning} />
                <label htmlFor="receipt" className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition ${scanning ? "border-brand-300 bg-brand-50" : "border-slate-300 bg-slate-50 hover:border-brand-400 hover:bg-brand-50"}`}>
                  {scanning ? <LoaderCircle className="mb-3 size-8 animate-spin text-brand-600" /> : <span className="mb-3 flex gap-2 text-brand-700"><Camera className="size-8" /><Upload className="size-8" /></span>}
                  <span className="font-medium text-slate-900">{scanning ? "Document wordt gelezen…" : "Foto maken of bestand kiezen"}</span>
                  <span className="mt-1 text-xs text-slate-500">JPG, PNG, WebP of PDF · max 8 MB</span>
                </label>
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500"><ScanLine className="mt-0.5 size-4 shrink-0" />De OCR-uitkomst is een voorstel. Controleer altijd leverancier, datum en BTW.</p>
              </>
            )}

            <form onSubmit={save} className="mt-6 grid gap-4">
              <fieldset disabled={form.locked} className="grid gap-4 [&_:disabled]:bg-slate-50 [&_:disabled]:opacity-100">
              <div className="grid gap-2"><Label htmlFor="supplier">Leverancier</Label><Input id="supplier" value={form.supplier} onChange={(event) => update("supplier", event.target.value)} required /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2"><Label htmlFor="expenseDate">Datum</Label><Input id="expenseDate" type="date" value={form.date} onChange={(event) => update("date", event.target.value)} required /></div>
                <div className="grid gap-2"><Label htmlFor="category">Categorie</Label><Select id="category" value={form.category} onChange={(event) => update("category", event.target.value)}>{expenseCategories.map((category) => <option key={category}>{category}</option>)}</Select></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2"><Label htmlFor="amountExcl">Bedrag excl. BTW</Label><Input id="amountExcl" type="number" min="0" step="0.01" value={form.amountExcl} onChange={(event) => update("amountExcl", event.target.value)} required /></div>
                <div className="grid gap-2"><Label htmlFor="vatAmount">BTW-bedrag</Label><Input id="vatAmount" type="number" min="0" step="0.01" value={form.vatAmount} onChange={(event) => update("vatAmount", event.target.value)} /></div>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50 p-3 text-sm"><span className="text-slate-500">Totaal</span><strong>{formatCurrency(total)}</strong></div>
              <div className="grid gap-2"><Label htmlFor="expenseStatus">Status</Label><Select id="expenseStatus" value={form.status} onChange={(event) => update("status", event.target.value as ExpenseStatus)}><option value="TE_CONTROLEREN">Te controleren</option><option value="VERWERKT">Verwerkt</option>{form.status === "VERVALLEN" ? <option value="VERVALLEN">Vervallen</option> : null}</Select></div>
              </fieldset>
              <div className="grid gap-2"><Label htmlFor="expenseNotes">Notities</Label><Textarea id="expenseNotes" value={form.notes} onChange={(event) => update("notes", event.target.value)} /></div>
              {form.receiptImageUrl ? <a href={form.receiptImageUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline"><FileText className="size-4" />Origineel document bekijken</a> : null}
              <div className="flex gap-2"><Button type="submit" variant="primary" className="flex-1" disabled={saving || scanning}>{saving ? <LoaderCircle className="animate-spin" /> : <Check />}{form.locked ? "Notities opslaan" : "Opslaan"}</Button>{form.id ? <Button type="button" variant="outline" onClick={() => setForm(emptyForm())}>Annuleren</Button> : null}</div>
            </form>
          </CardContent>
        </Card>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-950">Recente uitgaven</h2>
          {loading ? <div className="grid gap-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-24" />)}</div> : expenses.length === 0 ? <EmptyState icon={ReceiptText} title="Nog geen uitgaven" description="Scan je eerste bon of voer een uitgave handmatig in." /> : (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {expenses.map((expense) => (
                <li key={expense.id} className="px-5 py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium text-slate-950">{expense.supplier}</span><ExpenseStatusBadge status={expense.status} /></div><p className="mt-1 text-sm text-slate-500">{formatDate(expense.date)} · {expense.category}</p></div>
                    <div className="flex items-center justify-between gap-3"><span className={cn("font-semibold", expense.status === "VERVALLEN" && "text-slate-500 line-through")}>{formatCurrency(expense.totalCents)}</span><div className="flex">{expense.status === "TE_CONTROLEREN" ? <Button variant="ghost" size="icon" onClick={() => markProcessed(expense)} title="Markeer als verwerkt" aria-label={`${expense.supplier}: markeer als verwerkt`}><Check /></Button> : null}<Button variant="ghost" size="icon" onClick={() => edit(expense)} title={isExpenseLocked(expense.status) ? "Bekijken" : "Bewerken"} aria-label={`${expense.supplier}: ${isExpenseLocked(expense.status) ? "bekijken" : "bewerken"}`}><Pencil /></Button>{expense.status === "VERWERKT" ? <Button variant="ghost" size="icon" onClick={() => voidExpense(expense)} title="Vervallen verklaren" aria-label={`${expense.supplier}: vervallen verklaren`}><Ban /></Button> : null}{canDeleteExpense(expense.status) ? <Button variant="ghost" size="icon" onClick={() => remove(expense)} title="Verwijderen" aria-label={`${expense.supplier}: verwijderen`} className="text-red-600"><Trash2 /></Button> : null}</div></div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
