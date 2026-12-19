"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, MessagesSquare, Play, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type AgentInfo = { key: string; name: string; role: string; description: string };

type MeetingSummary = {
  id: string;
  question: string;
  agentKeys: string[];
  status: string;
  createdAt: string;
  completedAt: string | null;
  adviceCount: number;
};

export function MeetingsView() {
  const router = useRouter();
  const [agents, setAgents] = useState<AgentInfo[] | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [meetings, setMeetings] = useState<MeetingSummary[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [question, setQuestion] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const [agentsResult, meetingsResult] = await Promise.all([
          apiFetch<{ configured: boolean; agents: AgentInfo[] }>("/api/agents"),
          apiFetch<MeetingSummary[]>("/api/meetings"),
        ]);
        if (!active) return;
        setAgents(agentsResult.agents);
        setConfigured(agentsResult.configured);
        setSelected(agentsResult.agents.map((agent) => agent.key));
        setMeetings(meetingsResult);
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

  function toggleAgent(key: string) {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  async function createMeeting(event: FormEvent) {
    event.preventDefault();
    if (selected.length === 0) {
      setFormError("Selecteer minimaal één boardlid");
      return;
    }
    setCreating(true);
    setFormError("");
    try {
      const meeting = await apiFetch<MeetingSummary>("/api/meetings", {
        method: "POST",
        body: JSON.stringify({ question, agentKeys: selected }),
      });
      toast.success("Vergadering aangemaakt");
      router.push(`/vergadering/${meeting.id}`);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Aanmaken mislukt");
      setCreating(false);
    }
  }

  if (loadError) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  const loading = agents === null || meetings === null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digitale managementvergadering"
        description="Stel een vraag aan je virtuele managementteam en ontvang adviezen met bronvermelding"
      />

      {configured === false ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">De AI-provider is nog niet geconfigureerd.</p>
          <p className="mt-1">
            Vergaderingen kunnen worden vastgelegd, maar het managementteam kan nog geen
            adviezen geven. Stel bij de hostingprovider de omgevingsvariabelen{" "}
            <code className="rounded bg-amber-100 px-1">AI_BASE_URL</code>,{" "}
            <code className="rounded bg-amber-100 px-1">AI_API_KEY</code> en{" "}
            <code className="rounded bg-amber-100 px-1">AI_MODEL</code> in (bijvoorbeeld voor
            Mistral, OpenAI of een OpenAI-compatibele gateway). Er worden nooit antwoorden
            gesimuleerd.
          </p>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessagesSquare className="size-5" /> Nieuwe vergadering
          </CardTitle>
          <CardDescription>
            Elk geselecteerd boardlid krijgt je vraag plus een momentopname van de
            organisatiegegevens (financiën, doelen, besluiten, documenten).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
              <LoaderCircle className="size-4 animate-spin" /> Laden…
            </div>
          ) : (
            <form onSubmit={createMeeting} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="meeting-question">Uw vraag aan het managementteam *</Label>
                <Textarea
                  id="meeting-question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Bijv. Hoe verbeteren we onze cashflow het komende kwartaal?"
                  required
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Deelnemende boardleden *</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {agents.map((agent) => (
                    <label
                      key={agent.key}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-brand-300 hover:bg-brand-50/50"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(agent.key)}
                        onChange={() => toggleAgent(agent.key)}
                        className="mt-1 size-4 rounded border-slate-300"
                      />
                      <span>
                        <span className="block font-medium text-slate-900">{agent.name}</span>
                        <span className="block text-xs text-slate-500">{agent.role}</span>
                        <span className="mt-1 block text-xs text-slate-500">{agent.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
              <Button type="submit" disabled={creating || question.trim().length === 0}>
                {creating ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="size-4" />}
                Vergadering aanmaken
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <Users className="size-5" /> Eerdere vergaderingen
        </h2>
        {loading ? null : meetings.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-500">
              Nog geen vergaderingen gehouden.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="divide-y divide-slate-100 p-0">
              {meetings.map((meeting) => (
                <Link
                  key={meeting.id}
                  href={`/vergadering/${meeting.id}`}
                  className="flex items-center gap-3 p-4 transition hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{meeting.question}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(meeting.createdAt)} · {meeting.adviceCount} adviezen
                    </p>
                  </div>
                  <Badge variant={meeting.status === "AFGEROND" ? "green" : "orange"}>
                    {meeting.status === "AFGEROND" ? "Afgerond" : "Open"}
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
