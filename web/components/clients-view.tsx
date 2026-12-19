"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { ClientFormDialog } from "@/components/client-form-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/client-api";
import { formatCurrency } from "@/lib/format";
import type { ClientDTO } from "@/types";

export function ClientsView() {
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<ClientDTO | null>(null);

  const load = useCallback(async () => {
    try {
      setClients(await apiFetch<ClientDTO[]>("/api/clients"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Klanten laden mislukt");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const data = await apiFetch<ClientDTO[]>("/api/clients");
        if (active) setClients(data);
      } catch (error) {
        if (active) toast.error(error instanceof Error ? error.message : "Klanten laden mislukt");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialLoad();
    return () => { active = false; };
  }, []);

  async function remove(client: ClientDTO) {
    if (!window.confirm(`${client.companyName} verwijderen?`)) return;
    try {
      await apiFetch(`/api/clients/${client.id}`, { method: "DELETE" });
      toast.success("Klant verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  return (
    <>
      <PageHeader title="Relaties" description="Klantgegevens, ontvangen bedragen en openstaande posten." actions={<Button variant="primary" onClick={() => { setSelected(null); setDialogOpen(true); }}><Plus />Nieuwe klant</Button>} />
      {loading ? <div className="grid gap-4 md:grid-cols-2">{[1, 2].map((item) => <Skeleton key={item} className="h-56" />)}</div> : clients.length === 0 ? (
        <EmptyState icon={Users} title="Nog geen klanten" description="Voeg een klant toe om facturen en uren aan te koppelen." action={<Button variant="primary" onClick={() => setDialogOpen(true)}><Plus />Klant toevoegen</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {clients.map((client) => (
            <Card key={client.id}>
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1"><h2 className="truncate font-semibold text-slate-950">{client.companyName}</h2><p className="text-sm text-slate-500">{client.contactPerson || "Geen contactpersoon"}</p></div>
                  <Button variant="ghost" size="icon" onClick={() => { setSelected(client); setDialogOpen(true); }} aria-label={`${client.companyName} bewerken`}><Pencil /></Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(client)} aria-label={`${client.companyName} verwijderen`} className="text-red-600 hover:bg-red-50"><Trash2 /></Button>
                </div>
                <div className="mt-4 space-y-1 text-sm text-slate-600">
                  <p>{client.address}{client.address ? ", " : ""}{client.postalCode} {client.city}</p>
                  {client.email ? <p className="flex items-center gap-2"><Mail className="size-4 text-slate-400" />{client.email}</p> : null}
                  {client.kvkNumber ? <p className="text-xs text-slate-500">KVK {client.kvkNumber}{client.vatNumber ? ` · BTW ${client.vatNumber}` : ""}</p> : null}
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4">
                  <div><dt className="text-sm text-slate-500">Ontvangen</dt><dd className="font-semibold text-slate-900">{formatCurrency(client.receivedCents || 0)}</dd></div>
                  <div><dt className="text-sm text-slate-500">Openstaand</dt><dd className="font-semibold text-slate-900">{formatCurrency(client.outstandingCents || 0)}</dd></div>
                </dl>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {clients.length > 0 ? <p className="mt-4 text-sm text-slate-500">Bedragen zijn inclusief btw en na aftrek van creditnota’s.</p> : null}
      <ClientFormDialog open={dialogOpen} onOpenChange={setDialogOpen} client={selected} onSaved={() => { setDialogOpen(false); void load(); }} />
    </>
  );
}
