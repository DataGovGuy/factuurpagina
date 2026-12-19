"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client-api";
import { centsToEuros, eurosToCents } from "@/lib/format";
import type { ProfileDTO } from "@/types";

const emptyProfile: ProfileDTO = {
  companyName: "",
  address: "",
  postalCode: "",
  city: "",
  country: "Nederland",
  kvkNumber: "",
  vatId: "",
  korApplied: false,
  iban: "",
  bic: "",
  email: "",
  phone: "",
  logoUrl: null,
  defaultInvoiceTerms: "Betaling binnen 30 dagen na factuurdatum.",
  paymentTermDays: 30,
  defaultHourlyRateCents: 8500,
};

export function SettingsView() {
  const [form, setForm] = useState<ProfileDTO>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiFetch<ProfileDTO>("/api/profile")
      .then(setForm)
      .catch((error) => toast.error(error instanceof Error ? error.message : "Factuurgegevens laden mislukt"))
      .finally(() => setLoading(false));
  }, []);

  function update<K extends keyof ProfileDTO>(key: K, value: ProfileDTO[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    try {
      const result = await apiFetch<{ url: string }>("/api/uploads", { method: "POST", body });
      update("logoUrl", result.url);
      toast.success("Logo geüpload. Sla de factuurgegevens op om te bevestigen.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Logo uploaden mislukt");
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await apiFetch<ProfileDTO>("/api/profile", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setForm(saved);
      toast.success("Factuurgegevens opgeslagen");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="grid gap-6"><Skeleton className="h-20" /><Skeleton className="h-96" /></div>;

  const checks = [
    { label: "Bedrijfsnaam en volledig adres", ok: Boolean(form.companyName && form.address && form.postalCode && form.city) },
    { label: "KVK-nummer en BTW-id (of KOR)", ok: Boolean(form.kvkNumber && (form.vatId || form.korApplied)) },
    { label: "IBAN voor betalingen", ok: Boolean(form.iban) },
    { label: "Standaard betalingstermijn", ok: form.paymentTermDays >= 0 },
  ];

  return (
    <>
      <PageHeader title="Factuurgegevens" description="Je bedrijfsgegevens worden op elke nieuwe factuur gebruikt." />
      <form onSubmit={save} className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader><CardTitle>Bedrijfsgegevens</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Bedrijfsnaam" className="sm:col-span-2"><Input value={form.companyName} onChange={(event) => update("companyName", event.target.value)} required /></Field>
              <Field label="Adres" className="sm:col-span-2"><Input value={form.address} onChange={(event) => update("address", event.target.value)} /></Field>
              <Field label="Postcode"><Input value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} /></Field>
              <Field label="Plaats"><Input value={form.city} onChange={(event) => update("city", event.target.value)} /></Field>
              <Field label="Land"><Input value={form.country} onChange={(event) => update("country", event.target.value)} /></Field>
              <Field label="E-mailadres"><Input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></Field>
              <Field label="Telefoon"><Input value={form.phone} onChange={(event) => update("phone", event.target.value)} /></Field>
              <Field label="KVK-nummer"><Input value={form.kvkNumber} onChange={(event) => update("kvkNumber", event.target.value)} /></Field>
              <Field label="BTW-id"><Input value={form.vatId} onChange={(event) => update("vatId", event.target.value)} placeholder="NL123456789B01" /></Field>
              <Field label="KOR toegepast (vrijgesteld van btw)" className="sm:col-span-2">
                <label className="flex items-start gap-3 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.korApplied}
                    onChange={(event) => update("korApplied", event.target.checked)}
                    className="mt-1 size-4 accent-brand-600"
                  />
                  <span>
                    Mijn onderneming valt onder de kleineondernemersregeling (KOR) en is vrijgesteld van btw.
                    Het BTW-id is dan niet verplicht op facturen; gebruik bij factuurregels de categorie
                    &quot;Vrijgesteld van btw&quot;.
                  </span>
                </label>
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Betaling en standaarden</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="IBAN"><Input value={form.iban} onChange={(event) => update("iban", event.target.value)} placeholder="NL00 BANK 0123 4567 89" /></Field>
              <Field label="BIC (optioneel)"><Input value={form.bic} onChange={(event) => update("bic", event.target.value)} /></Field>
              <Field label="Betaaltermijn (dagen)"><Input type="number" min="0" max="365" value={form.paymentTermDays} onChange={(event) => update("paymentTermDays", Number(event.target.value))} /></Field>
              <Field label="Standaard uurtarief (EUR)"><Input type="number" min="0" step="0.01" value={centsToEuros(form.defaultHourlyRateCents)} onChange={(event) => update("defaultHourlyRateCents", eurosToCents(event.target.value))} /></Field>
              <Field label="Standaard factuurvoorwaarden" className="sm:col-span-2"><Textarea value={form.defaultInvoiceTerms} onChange={(event) => update("defaultInvoiceTerms", event.target.value)} /></Field>
              <Field label="Logo (JPG, PNG of WebP)" className="sm:col-span-2">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadLogo(event.target.files?.[0])} disabled={uploading} />
                  {uploading ? <LoaderCircle className="size-5 animate-spin text-brand-600" /> : <Upload className="size-5 text-slate-400" />}
                </div>
              </Field>
              {form.logoUrl ? <div className="sm:col-span-2"><a href={form.logoUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand-700 hover:underline">Geüpload logo bekijken</a></div> : null}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:sticky lg:top-6">
          <Card>
            <CardHeader><CardTitle>Factuurgereed?</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              {checks.map((check) => <div key={check.label} className="flex items-start gap-2 text-sm">{check.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-orange-500" />}<span>{check.label}</span></div>)}
            </CardContent>
          </Card>
          <Button type="submit" variant="primary" size="lg" disabled={saving || uploading}>{saving ? <LoaderCircle className="animate-spin" /> : <Save />}Factuurgegevens opslaan</Button>
        </div>
      </form>
    </>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`grid gap-2 ${className || ""}`}><span className="text-sm font-medium text-slate-700">{label}</span>{children}</label>;
}
