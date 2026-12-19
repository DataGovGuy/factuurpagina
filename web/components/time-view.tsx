"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Clock3, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ActiveTimer } from "@/components/active-timer";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/client-api";
import { centsToEuros, eurosToCents, formatCurrency, formatDate, formatDuration } from "@/lib/format";
import type { ClientDTO, ProfileDTO, TimeEntryDTO } from "@/types";

function toDateTimeLocal(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function TimeView() {
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [entries, setEntries] = useState<TimeEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clientId, setClientId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [hourlyRate, setHourlyRate] = useState("85,00");
  const [manualStart, setManualStart] = useState(() => toDateTimeLocal(new Date()));
  const [manualEnd, setManualEnd] = useState(() => toDateTimeLocal(new Date(Date.now() + 3600000)));

  const load = useCallback(async () => {
    try {
      const [clientData, entryData, profile] = await Promise.all([
        apiFetch<ClientDTO[]>("/api/clients"),
        apiFetch<TimeEntryDTO[]>("/api/time-entries"),
        apiFetch<ProfileDTO>("/api/profile"),
      ]);
      setClients(clientData);
      setEntries(entryData);
      setClientId((current) => current || clientData[0]?.id || "");
      setHourlyRate((current) => current === "85,00" ? centsToEuros(profile.defaultHourlyRateCents) : current);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Uren laden mislukt");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const [clientData, entryData, profile] = await Promise.all([
          apiFetch<ClientDTO[]>("/api/clients"),
          apiFetch<TimeEntryDTO[]>("/api/time-entries"),
          apiFetch<ProfileDTO>("/api/profile"),
        ]);
        if (active) {
          setClients(clientData);
          setEntries(entryData);
          setClientId((current) => current || clientData[0]?.id || "");
          setHourlyRate((current) => current === "85,00" ? centsToEuros(profile.defaultHourlyRateCents) : current);
        }
      } catch (error) {
        if (active) toast.error(error instanceof Error ? error.message : "Uren laden mislukt");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialLoad();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!loading && new URLSearchParams(window.location.search).get("timer") === "1") {
      document.getElementById("timer-description")?.focus();
    }
  }, [loading]);

  const activeTimer = entries.find((entry) => !entry.endTime) || null;

  function validCommon() {
    if (!clientId || !description.trim() || eurosToCents(hourlyRate) <= 0) {
      toast.error("Kies een klant en vul een omschrijving en uurtarief in");
      return false;
    }
    return true;
  }

  async function startTimer() {
    if (!validCommon()) return;
    setSaving(true);
    try {
      await apiFetch("/api/time-entries", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          projectName,
          description,
          hourlyRateCents: eurosToCents(hourlyRate),
          startTime: new Date().toISOString(),
          endTime: null,
        }),
      });
      toast.success("Timer gestart");
      setDescription("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Timer starten mislukt");
    } finally {
      setSaving(false);
    }
  }

  async function addManual(event: FormEvent) {
    event.preventDefault();
    if (!validCommon()) return;
    setSaving(true);
    try {
      await apiFetch("/api/time-entries", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          projectName,
          description,
          hourlyRateCents: eurosToCents(hourlyRate),
          startTime: new Date(manualStart).toISOString(),
          endTime: new Date(manualEnd).toISOString(),
        }),
      });
      toast.success("Uren toegevoegd");
      setDescription("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Uren toevoegen mislukt");
    } finally {
      setSaving(false);
    }
  }

  async function remove(entry: TimeEntryDTO) {
    if (!window.confirm("Deze urenregistratie verwijderen?")) return;
    try {
      await apiFetch(`/api/time-entries/${entry.id}`, { method: "DELETE" });
      toast.success("Urenregistratie verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  if (loading) return <div className="grid gap-6"><Skeleton className="h-24" /><Skeleton className="h-72" /><Skeleton className="h-96" /></div>;

  return (
    <>
      <PageHeader title="Urenregistratie" description="Houd per klant bij welke uren nog gefactureerd moeten worden." />
      <div className="grid gap-6">
        {activeTimer ? <ActiveTimer timer={activeTimer} onStopped={load} /> : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Play className="size-5 text-brand-600" />Timer starten</CardTitle></CardHeader>
            <CardContent>
              <CommonFields idPrefix="timer" clients={clients} clientId={clientId} setClientId={setClientId} projectName={projectName} setProjectName={setProjectName} description={description} setDescription={setDescription} hourlyRate={hourlyRate} setHourlyRate={setHourlyRate} disabled={Boolean(activeTimer)} />
              <Button variant="primary" className="mt-4 w-full" onClick={startTimer} disabled={saving || Boolean(activeTimer) || clients.length === 0}><Play />Start timer</Button>
              {clients.length === 0 ? <p className="mt-3 text-center text-xs text-slate-500">Maak eerst een klant aan bij Relaties.</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Plus className="size-5 text-brand-600" />Handmatig uren invoeren</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addManual}>
                <CommonFields idPrefix="manual" clients={clients} clientId={clientId} setClientId={setClientId} projectName={projectName} setProjectName={setProjectName} description={description} setDescription={setDescription} hourlyRate={hourlyRate} setHourlyRate={setHourlyRate} />
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="grid gap-2"><Label htmlFor="manualStart">Start</Label><Input id="manualStart" type="datetime-local" value={manualStart} onChange={(event) => setManualStart(event.target.value)} required /></div>
                  <div className="grid gap-2"><Label htmlFor="manualEnd">Eind</Label><Input id="manualEnd" type="datetime-local" value={manualEnd} onChange={(event) => setManualEnd(event.target.value)} required /></div>
                </div>
                <Button type="submit" variant="primary" className="mt-4 w-full" disabled={saving || clients.length === 0}><Plus />Uren toevoegen</Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-950">Registraties</h2>
          {entries.length === 0 ? <EmptyState icon={Clock3} title="Nog geen uren" description="Start de timer of voeg handmatig gewerkte uren toe." /> : (
            <Card className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <div key={entry.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium text-slate-900">{entry.description}</span>{entry.isBilled ? <Badge variant="green">Gefactureerd</Badge> : <Badge variant="blue">Open</Badge>}</div><p className="mt-1 text-sm text-slate-500">{entry.client?.companyName}{entry.projectName ? ` · ${entry.projectName}` : ""} · {formatDate(entry.startTime)}</p></div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end"><div className="sm:text-right"><div className="font-medium">{formatDuration(entry.durationMinutes)}</div><div className="text-xs text-slate-500">{formatCurrency(Math.round(((entry.durationMinutes || 0) / 60) * entry.hourlyRateCents))}</div></div>{!entry.isBilled && entry.endTime ? <Button variant="ghost" size="icon" onClick={() => remove(entry)} className="text-red-600" aria-label="Verwijderen"><Trash2 /></Button> : null}</div>
                </div>
              ))}
            </Card>
          )}
        </section>
      </div>
    </>
  );
}

function CommonFields({ idPrefix, clients, clientId, setClientId, projectName, setProjectName, description, setDescription, hourlyRate, setHourlyRate, disabled = false }: {
  idPrefix: string;
  clients: ClientDTO[];
  clientId: string;
  setClientId: (value: string) => void;
  projectName: string;
  setProjectName: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  hourlyRate: string;
  setHourlyRate: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-2"><Label htmlFor={`${idPrefix}-client`}>Klant</Label><Select id={`${idPrefix}-client`} value={clientId} onChange={(event) => setClientId(event.target.value)} disabled={disabled}><option value="">Selecteer klant…</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.companyName}</option>)}</Select></div>
      <div className="grid gap-2"><Label htmlFor={`${idPrefix}-project`}>Project (optioneel)</Label><Input id={`${idPrefix}-project`} value={projectName} onChange={(event) => setProjectName(event.target.value)} disabled={disabled} /></div>
      <div className="grid gap-2"><Label htmlFor={`${idPrefix}-description`}>Omschrijving</Label><Input id={`${idPrefix}-description`} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Waar heb je aan gewerkt?" disabled={disabled} /></div>
      <div className="grid gap-2"><Label htmlFor={`${idPrefix}-rate`}>Uurtarief (EUR)</Label><Input id={`${idPrefix}-rate`} type="number" min="0" step="0.01" value={hourlyRate} onChange={(event) => setHourlyRate(event.target.value)} disabled={disabled} /></div>
    </div>
  );
}
