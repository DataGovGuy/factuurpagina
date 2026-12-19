"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, Plus, Scale, Target, Trash2 } from "lucide-react";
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
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client-api";
import { formatDate, toDateInputValue } from "@/lib/format";

type Objective = {
  id: string;
  title: string;
  description: string;
  status: "ACTIEF" | "BEHAALD" | "GEPARKEERD";
  targetDate: string | null;
  createdAt: string;
};

type Decision = {
  id: string;
  title: string;
  context: string;
  decision: string;
  decidedAt: string;
  createdAt: string;
};

const objectiveStatusLabel: Record<string, string> = {
  ACTIEF: "Actief",
  BEHAALD: "Behaald",
  GEPARKEERD: "Geparkeerd",
};

const emptyObjective = { title: "", description: "", status: "ACTIEF", targetDate: "" };
const emptyDecision = { title: "", context: "", decision: "", decidedAt: toDateInputValue() };

export function StrategieView() {
  const [objectives, setObjectives] = useState<Objective[] | null>(null);
  const [decisions, setDecisions] = useState<Decision[] | null>(null);
  const [loadError, setLoadError] = useState("");

  const [objectiveDialog, setObjectiveDialog] = useState(false);
  const [objectiveForm, setObjectiveForm] = useState(emptyObjective);
  const [decisionDialog, setDecisionDialog] = useState(false);
  const [decisionForm, setDecisionForm] = useState(emptyDecision);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const [objectiveResult, decisionResult] = await Promise.all([
        apiFetch<Objective[]>("/api/objectives"),
        apiFetch<Decision[]>("/api/decisions"),
      ]);
      setObjectives(objectiveResult);
      setDecisions(decisionResult);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const [objectiveResult, decisionResult] = await Promise.all([
          apiFetch<Objective[]>("/api/objectives"),
          apiFetch<Decision[]>("/api/decisions"),
        ]);
        if (!active) return;
        setObjectives(objectiveResult);
        setDecisions(decisionResult);
        setLoadError("");
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Laden mislukt");
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, []);

  async function saveObjective(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await apiFetch("/api/objectives", {
        method: "POST",
        body: JSON.stringify({
          ...objectiveForm,
          targetDate: objectiveForm.targetDate || null,
        }),
      });
      toast.success("Doelstelling toegevoegd");
      setObjectiveDialog(false);
      setObjectiveForm(emptyObjective);
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  }

  async function setObjectiveStatus(objective: Objective, status: string) {
    try {
      await apiFetch(`/api/objectives/${objective.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success("Status bijgewerkt");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bijwerken mislukt");
    }
  }

  async function removeObjective(objective: Objective) {
    if (!window.confirm(`Doelstelling "${objective.title}" verwijderen?`)) return;
    try {
      await apiFetch(`/api/objectives/${objective.id}`, { method: "DELETE" });
      toast.success("Doelstelling verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  async function saveDecision(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await apiFetch("/api/decisions", { method: "POST", body: JSON.stringify(decisionForm) });
      toast.success("Besluit geregistreerd");
      setDecisionDialog(false);
      setDecisionForm(emptyDecision);
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Opslaan mislukt");
    } finally {
      setSaving(false);
    }
  }

  async function removeDecision(decision: Decision) {
    if (!window.confirm(`Besluit "${decision.title}" verwijderen?`)) return;
    try {
      await apiFetch(`/api/decisions/${decision.id}`, { method: "DELETE" });
      toast.success("Besluit verwijderd");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  if (loadError) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  const loading = objectives === null || decisions === null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Strategie & besluiten"
        description="Doelstellingen en het besluitlogboek van de organisatie"
      />

      {loading ? (
        <div className="flex items-center gap-2 py-16 text-sm text-slate-500">
          <LoaderCircle className="size-4 animate-spin" /> Strategie laden…
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Target className="size-5" /> Doelstellingen
              </h2>
              <Button
                size="sm"
                onClick={() => {
                  setObjectiveForm(emptyObjective);
                  setFormError("");
                  setObjectiveDialog(true);
                }}
              >
                <Plus className="size-4" /> Doel toevoegen
              </Button>
            </div>
            {objectives.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-slate-500">
                  Nog geen doelstellingen vastgelegd.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {objectives.map((objective) => (
                  <Card key={objective.id}>
                    <CardHeader className="space-y-1 pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base">{objective.title}</CardTitle>
                        <Badge
                          variant={objective.status === "ACTIEF" ? "blue" : "outline"}
                        >
                          {objectiveStatusLabel[objective.status] ?? objective.status}
                        </Badge>
                      </div>
                      {objective.targetDate ? (
                        <CardDescription>Doel datum: {formatDate(objective.targetDate)}</CardDescription>
                      ) : null}
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {objective.description ? (
                        <p className="text-sm text-slate-600">{objective.description}</p>
                      ) : null}
                      <div className="flex items-center gap-2">
                        <Select
                          value={objective.status}
                          onChange={(e) => setObjectiveStatus(objective, e.target.value)}
                          className="h-8 w-36 text-xs"
                          aria-label="Status wijzigen"
                        >
                          <option value="ACTIEF">Actief</option>
                          <option value="BEHAALD">Behaald</option>
                          <option value="GEPARKEERD">Geparkeerd</option>
                        </Select>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="ml-auto"
                          onClick={() => removeObjective(objective)}
                          aria-label="Verwijderen"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Scale className="size-5" /> Besluitlogboek
              </h2>
              <Button
                size="sm"
                onClick={() => {
                  setDecisionForm({ ...emptyDecision, decidedAt: toDateInputValue() });
                  setFormError("");
                  setDecisionDialog(true);
                }}
              >
                <Plus className="size-4" /> Besluit registreren
              </Button>
            </div>
            {decisions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-slate-500">
                  Nog geen besluiten geregistreerd.
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="divide-y divide-slate-100 p-0">
                  {decisions.map((decision) => (
                    <div key={decision.id} className="flex items-start gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{decision.title}</p>
                        <p className="mt-1 text-sm text-slate-600">{decision.decision}</p>
                        {decision.context ? (
                          <p className="mt-1 text-xs text-slate-500">Context: {decision.context}</p>
                        ) : null}
                        <p className="mt-1 text-xs text-slate-400">
                          Besloten op {formatDate(decision.decidedAt)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeDecision(decision)}
                        aria-label="Verwijderen"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </section>
        </>
      )}

      <Dialog open={objectiveDialog} onOpenChange={setObjectiveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nieuwe doelstelling</DialogTitle>
            <DialogDescription>Leg een meetbaar doel vast voor de organisatie.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveObjective} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="obj-title">Titel *</Label>
              <Input
                id="obj-title"
                value={objectiveForm.title}
                onChange={(e) => setObjectiveForm({ ...objectiveForm, title: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="obj-description">Omschrijving</Label>
              <Textarea
                id="obj-description"
                value={objectiveForm.description}
                onChange={(e) => setObjectiveForm({ ...objectiveForm, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="obj-status">Status</Label>
                <Select
                  id="obj-status"
                  value={objectiveForm.status}
                  onChange={(e) => setObjectiveForm({ ...objectiveForm, status: e.target.value })}
                >
                  <option value="ACTIEF">Actief</option>
                  <option value="BEHAALD">Behaald</option>
                  <option value="GEPARKEERD">Geparkeerd</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="obj-target">Streefdatum</Label>
                <Input
                  id="obj-target"
                  type="date"
                  value={objectiveForm.targetDate}
                  onChange={(e) => setObjectiveForm({ ...objectiveForm, targetDate: e.target.value })}
                />
              </div>
            </div>
            {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setObjectiveDialog(false)}>
                Annuleren
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Opslaan…" : "Opslaan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={decisionDialog} onOpenChange={setDecisionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Besluit registreren</DialogTitle>
            <DialogDescription>
              Leg vast wat is besloten, de context en de datum — het besluitlogboek is de
              geheugen van de organisatie.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveDecision} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="dec-title">Titel *</Label>
              <Input
                id="dec-title"
                value={decisionForm.title}
                onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dec-decision">Besluit *</Label>
              <Textarea
                id="dec-decision"
                value={decisionForm.decision}
                onChange={(e) => setDecisionForm({ ...decisionForm, decision: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dec-context">Context / overweging</Label>
              <Textarea
                id="dec-context"
                value={decisionForm.context}
                onChange={(e) => setDecisionForm({ ...decisionForm, context: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dec-date">Datum besluit</Label>
              <Input
                id="dec-date"
                type="date"
                value={decisionForm.decidedAt}
                onChange={(e) => setDecisionForm({ ...decisionForm, decidedAt: e.target.value })}
              />
            </div>
            {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDecisionDialog(false)}>
                Annuleren
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Opslaan…" : "Registreren"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
