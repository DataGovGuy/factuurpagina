"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BookOpenCheck, LoaderCircle, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type Advice = {
  id: string;
  agentKey: string;
  agentName: string;
  content: string;
  sources: { label: string; detail: string }[];
  model: string;
  createdAt: string;
};

type MeetingDetail = {
  id: string;
  question: string;
  agentKeys: string[];
  status: string;
  createdAt: string;
  completedAt: string | null;
  advices: Advice[];
};

export function MeetingDetailView() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState("");
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState("");

  const load = useCallback(async () => {
    try {
      const [meetingResult, agentsResult] = await Promise.all([
        apiFetch<MeetingDetail>(`/api/meetings/${params.id}`),
        apiFetch<{ configured: boolean }>("/api/agents"),
      ]);
      setMeeting(meetingResult);
      setConfigured(agentsResult.configured);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Laden mislukt");
    }
  }, [params.id]);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const [meetingResult, agentsResult] = await Promise.all([
          apiFetch<MeetingDetail>(`/api/meetings/${params.id}`),
          apiFetch<{ configured: boolean }>("/api/agents"),
        ]);
        if (!active) return;
        setMeeting(meetingResult);
        setConfigured(agentsResult.configured);
        setLoadError("");
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Laden mislukt");
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, [params.id]);

  async function runMeeting() {
    setRunning(true);
    setRunError("");
    try {
      const result = await apiFetch<{ stored: unknown[]; failures: { agentKey: string; error: string }[] }>(
        `/api/meetings/${params.id}/run`,
        { method: "POST" },
      );
      if (result.failures.length > 0) {
        toast.warning(
          `Deels gelukt: ${result.failures.map((failure) => failure.error).join("; ")}`,
        );
      } else {
        toast.success("De vergadering is afgerond");
      }
      await load();
    } catch (error) {
      setRunError(error instanceof Error ? error.message : "De vergadering mislukte");
    } finally {
      setRunning(false);
    }
  }

  async function deleteMeeting() {
    if (!meeting || !window.confirm("Deze vergadering met alle adviezen verwijderen?")) return;
    try {
      await apiFetch(`/api/meetings/${meeting.id}`, { method: "DELETE" });
      toast.success("Vergadering verwijderd");
      router.push("/vergadering");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verwijderen mislukt");
    }
  }

  if (loadError) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  if (!meeting) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-slate-500">
        <LoaderCircle className="size-4 animate-spin" /> Vergadering laden…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/vergadering"
        className="inline-flex items-center gap-1 text-sm text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="size-4" /> Alle vergaderingen
      </Link>

      <PageHeader
        title="Vergadering"
        description={`Aangemaakt op ${formatDate(meeting.createdAt)}`}
        actions={
          <Button variant="ghost" size="icon" onClick={deleteMeeting} aria-label="Vergadering verwijderen">
            <Trash2 className="size-4" />
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base">Vraag aan het managementteam</CardTitle>
            <Badge variant={meeting.status === "AFGEROND" ? "green" : "orange"}>
              {meeting.status === "AFGEROND" ? "Afgerond" : "Open"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap text-slate-700">{meeting.question}</p>
        </CardContent>
      </Card>

      {meeting.status === "OPEN" ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              {configured === false
                ? "De AI-provider is nog niet geconfigureerd; het managementteam kan nog geen adviezen geven."
                : "Start de vergadering om de geselecteerde boardleden om advies te vragen."}
            </p>
            <Button onClick={runMeeting} disabled={running || configured === false}>
              {running ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="size-4" />}
              {running ? "Boardleden zijn aan het beraadslagen…" : "Start de vergadering"}
            </Button>
          </CardContent>
          {runError ? (
            <p className="px-4 pb-4 text-sm text-red-600">{runError}</p>
          ) : null}
        </Card>
      ) : null}

      {meeting.advices.length === 0 && meeting.status === "AFGEROND" ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-slate-500">
            Deze vergadering is afgerond zonder adviezen.
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        {meeting.advices.map((advice) => (
          <Card key={advice.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpenCheck className="size-5 text-brand-700" />
                Advies van {advice.agentName}
              </CardTitle>
              <CardDescription>
                {formatDate(advice.createdAt)}
                {advice.model ? ` · model: ${advice.model}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {advice.content}
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Bronvermelding
                </p>
                {advice.sources.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Dit advies bevat geen bronvermelding.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {advice.sources.map((source, index) => (
                      <li key={index} className="text-xs text-slate-600">
                        <span className="font-medium text-slate-900">{source.label}:</span>{" "}
                        {source.detail}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
