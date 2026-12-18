"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/client-api";
import type { ClientDTO } from "@/types";

const emptyClient = {
  companyName: "",
  contactPerson: "",
  email: "",
  address: "",
  postalCode: "",
  city: "",
  kvkNumber: "",
  vatNumber: "",
};

export function ClientFormDialog({ open, onOpenChange, client, onSaved }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: ClientDTO | null;
  onSaved: (client: ClientDTO) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{client ? "Klant bewerken" : "Nieuwe klant"}</DialogTitle>
          <DialogDescription>Adresgegevens zijn nodig voor een wettelijk volledige factuur.</DialogDescription>
        </DialogHeader>
        {open ? <ClientForm client={client} onSaved={onSaved} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ClientForm({ client, onSaved, onCancel }: {
  client?: ClientDTO | null;
  onSaved: (client: ClientDTO) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(() => client ? {
    companyName: client.companyName,
    contactPerson: client.contactPerson,
    email: client.email,
    address: client.address,
    postalCode: client.postalCode,
    city: client.city,
    kvkNumber: client.kvkNumber,
    vatNumber: client.vatNumber,
  } : emptyClient);
  const [saving, setSaving] = useState(false);

  function update(field: keyof typeof emptyClient, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await apiFetch<ClientDTO>(client ? `/api/clients/${client.id}` : "/api/clients", {
        method: client ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      toast.success(client ? "Klant bijgewerkt" : "Klant toegevoegd");
      onSaved(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bedrijfsnaam" className="sm:col-span-2"><Input value={form.companyName} onChange={(event) => update("companyName", event.target.value)} required /></Field>
        <Field label="Contactpersoon"><Input value={form.contactPerson} onChange={(event) => update("contactPerson", event.target.value)} /></Field>
        <Field label="E-mailadres"><Input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></Field>
        <Field label="Adres" className="sm:col-span-2"><Input value={form.address} onChange={(event) => update("address", event.target.value)} placeholder="Straatnaam en huisnummer" /></Field>
        <Field label="Postcode"><Input value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="1234 AB" /></Field>
        <Field label="Plaats"><Input value={form.city} onChange={(event) => update("city", event.target.value)} /></Field>
        <Field label="KVK-nummer"><Input value={form.kvkNumber} onChange={(event) => update("kvkNumber", event.target.value)} /></Field>
        <Field label="BTW-nummer"><Input value={form.vatNumber} onChange={(event) => update("vatNumber", event.target.value)} placeholder="NL123456789B01" /></Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Annuleren</Button>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? <LoaderCircle className="animate-spin" /> : null}Opslaan</Button>
      </DialogFooter>
    </form>
  );
}

function Field({ label, className, children }: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return <label className={`grid gap-2 ${className || ""}`}><span className="text-sm font-medium text-slate-700">{label}</span>{children}</label>;
}
