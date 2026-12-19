"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/client-api";

type LegalEntity = {
  id: string;
  name: string;
  legalForm: string;
  kvkNumber: string;
  vatId: string;
  address: string;
  postalCode: string;
  city: string;
  isDefault: boolean;
};

const emptyForm = {
  name: "",
  legalForm: "BV",
  kvkNumber: "",
  vatId: "",
  address: "",
  postalCode: "",
  city: "",
  isDefault: false,
};

export function DossierView() {
  const [entities, setEntities] = useState<LegalEntity[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LegalEntity | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      setEntities(await apiFetch<LegalEntity[]>("/api/legal-entities"));
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const result = await apiFetch<LegalEntity[]>("/api/legal-entities");
        if (active) {
          setEntities(result);
          setLoadError("");
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Laden mislukt");
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setDialogOpen(true);
  }

  function openEdit(entity: LegalEntity) {
    setEditing(entity);
    setForm({
      name: entity.name,
      legalForm: entity.legalForm,
      kvkNumber: entity.kvkNumber,
      vatId: entity.vatId,
      address: entity.address,
      postalCode: entity.postalCode,
      city: entity.city,
      isDefault: entity.isDefault,
    });
    setFormError("");
    setDialogOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      if (editing) {
        await apiFetch(`/api/legal-entities/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        toast.success("Entiteit bijgewerkt");
      } else {
        await apiFetch("/api/legal-entities", { method: "POST", body: JSON.stringify(form) });
        toast.success("Entiteit toegevoegd");
      }
      setDialogOpen(false);
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  }

  async function remove(entity: LegalEntity) {
    if (!window.confirm(`Entiteit "${entity.name}" verwijderen?`)) return;
    try {
      await apiFetch(`/api/legal-entities/${entity.id}`, { method: "DELETE" });
      toast.success("Entiteit verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bedrijfsdossier"
        description="Juridische entiteiten en bedrijfsgegevens van de organisatie"
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Entiteit toevoegen
          </Button>
        }
      />

      {loadError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>
      ) : entities === null ? (
        <div className="flex items-center gap-2 py-16 text-sm text-slate-500">
          <LoaderCircle className="size-4 animate-spin" /> Dossier laden…
        </div>
      ) : entities.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Building2 className="size-8 text-slate-300" />
            <p className="text-sm text-slate-500">
              Nog geen juridische entiteiten. Voeg je BV, eenmanszaak of holding toe.
            </p>
            <Button variant="outline" onClick={openCreate}>
              <Plus className="size-4" /> Eerste entiteit toevoegen
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {entities.map((entity) => (
            <Card key={entity.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {entity.name}
                    {entity.isDefault ? <Badge>Standaard</Badge> : null}
                  </CardTitle>
                  <CardDescription>{entity.legalForm}</CardDescription>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(entity)} aria-label="Bewerken">
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(entity)} aria-label="Verwijderen">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-slate-600">
                {entity.kvkNumber ? <p>KvK: {entity.kvkNumber}</p> : null}
                {entity.vatId ? <p>BTW-id: {entity.vatId}</p> : null}
                {entity.address || entity.postalCode || entity.city ? (
                  <p>
                    {[entity.address, [entity.postalCode, entity.city].filter(Boolean).join(" ")]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Entiteit bewerken" : "Nieuwe entiteit"}</DialogTitle>
            <DialogDescription>
              Juridische gegevens die op facturen en in het dossier gebruikt worden.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="entity-name">Naam *</Label>
                <Input
                  id="entity-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="entity-form">Rechtsvorm</Label>
                <Input
                  id="entity-form"
                  value={form.legalForm}
                  onChange={(e) => setForm({ ...form, legalForm: e.target.value })}
                  placeholder="BV, NV, Eenmanszaak…"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="entity-kvk">KvK-nummer</Label>
                <Input
                  id="entity-kvk"
                  value={form.kvkNumber}
                  onChange={(e) => setForm({ ...form, kvkNumber: e.target.value })}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="entity-vat">BTW-id</Label>
                <Input
                  id="entity-vat"
                  value={form.vatId}
                  onChange={(e) => setForm({ ...form, vatId: e.target.value })}
                  placeholder="NL…B01"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="entity-address">Adres</Label>
                <Input
                  id="entity-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="entity-postal">Postcode</Label>
                <Input
                  id="entity-postal"
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="entity-city">Plaats</Label>
                <Input
                  id="entity-city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  className="size-4 rounded border-slate-300"
                />
                Standaardentiteit voor deze organisatie
              </label>
            </div>
            {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annuleren
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Opslaan…" : "Opslaan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
