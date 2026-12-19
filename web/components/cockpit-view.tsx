"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client-api";
import { agendaHeading, buildTimeline, type AgendaItem, type CockpitData } from "@/lib/cockpit";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const VISIBLE_ITEMS = 5;

function formatDay(day: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("nl-NL", { ...options, timeZone: "Europe/Amsterdam" }).format(new Date(day.length === 10 ? `${day}T12:00:00Z` : day));
}
const dayMonth = (day: string) => formatDay(day, { day: "numeric", month: "long" });
const fullDate = (day: string) => formatDay(day, { day: "numeric", month: "long", year: "numeric" });

export function CockpitView() {
  const [data, setData] = useState<CockpitData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<CockpitData>("/api/cockpit");
      setData(result);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Laden mislukt");
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<CockpitData>("/api/cockpit")
      .then((result) => { if (active) setData(result); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Laden mislukt"); });
    return () => { active = false; };
  }, []);

  if (error) {
    return <EmptyState icon={CircleAlert} title="Cockpit niet geladen" description={error} action={<Button onClick={load}>Opnieuw proberen</Button>} />;
  }

  return (
    <>
      {/* Het laken: loopt door vanuit de zijbalk, de agenda ligt erop. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-52 bg-brand-600 lg:h-60" />
      <div className="relative">
        {data ? <Cockpit data={data} /> : <CockpitSkeleton />}
      </div>
    </>
  );
}

function Cockpit({ data }: { data: CockpitData }) {
  return (
    <div className="grid gap-10">
      <section aria-labelledby="agenda-titel">
        <p className="text-brand-100 first-letter:uppercase">{formatDay(data.today, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 id="agenda-titel" className="mb-6 mt-1 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {agendaHeading(data.agenda.length, data.canWrite)}
        </h1>
        <Agenda items={data.agenda} canWrite={data.canWrite} />
      </section>

      <div className="grid gap-10 xl:grid-cols-3">
        <Objectives objectives={data.objectives} today={data.today} canWrite={data.canWrite} className="xl:col-span-2" />
        {data.canWrite ? <AskBoard board={data.board} /> : <LatestDecision decision={data.latestDecision} />}
      </div>

      <div className="grid gap-10 xl:grid-cols-3">
        <Money money={data.money} year={data.today.slice(0, 4)} className="xl:col-span-2" />
        {data.canWrite ? <LatestDecision decision={data.latestDecision} /> : null}
      </div>
    </div>
  );
}

type AgendaRow = { key: string; title: string; detail: string; late: boolean; amountCents?: number; href: string; action: string };

function toRow(item: AgendaItem, canWrite: boolean): AgendaRow {
  switch (item.kind) {
    case "invoice":
      return {
        key: item.id,
        title: `${item.clientName} is ${item.daysLate} ${item.daysLate === 1 ? "dag" : "dagen"} te laat met betalen`,
        detail: `Factuur ${item.invoiceNumber}, vervallen op ${dayMonth(item.dueDay)}`,
        late: true,
        amountCents: item.amountCents,
        href: `/facturen/${item.id}`,
        action: "Bekijk factuur",
      };
    case "objective":
      return {
        key: item.id,
        title: `Het doel ‘${item.title}’ is over de streefdatum`,
        detail: `Streefdatum was ${fullDate(item.targetDay)}`,
        late: true,
        href: "/strategie",
        action: canWrite ? "Werk doel bij" : "Bekijk doel",
      };
    case "meeting":
      return {
        key: item.id,
        title: `Je managementteam heeft nog niet geadviseerd over ‘${item.question}’`,
        detail: `Vraag vastgelegd op ${dayMonth(item.createdAt)}`,
        late: false,
        href: `/vergadering/${item.id}`,
        action: canWrite ? "Vraag advies" : "Bekijk vraag",
      };
    case "expenses":
      return {
        key: "expenses",
        title: item.count === 1 ? "Eén bon wacht op controle" : `${item.count} bonnen wachten op controle`,
        detail: item.supplier ?? "Controleer leverancier, datum en btw",
        late: false,
        amountCents: item.totalCents,
        href: "/uitgaven",
        action: canWrite ? "Controleer" : "Bekijk",
      };
  }
}

function Agenda({ items, canWrite }: { items: AgendaItem[]; canWrite: boolean }) {
  const [showAll, setShowAll] = useState(false);
  if (items.length === 0) {
    return (
      <div className="rounded-lg bg-white px-6 py-12 text-center shadow-lg shadow-brand-950/10">
        <p className="text-slate-600">Er zijn geen te late facturen, verlopen doelen of bonnen om te controleren.</p>
      </div>
    );
  }
  const rows = items.map((item) => toRow(item, canWrite));
  const visible = showAll ? rows : rows.slice(0, VISIBLE_ITEMS);
  return (
    <div className="rounded-lg bg-white shadow-lg shadow-brand-950/10">
      <ol className="divide-y divide-slate-200">
        {visible.map((row) => (
          <li key={row.key} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5 sm:flex-nowrap sm:px-7">
            <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
              <h2 className="line-clamp-3 font-semibold text-slate-900 sm:text-lg">{row.title}</h2>
              <p className={cn("mt-0.5 text-sm", row.late ? "text-red-700" : "text-slate-500")}>{row.detail}</p>
            </div>
            {row.amountCents !== undefined ? (
              <p className="whitespace-nowrap text-lg font-semibold text-slate-900">{formatCurrency(row.amountCents)}</p>
            ) : null}
            <Button variant="outline" className="sm:min-w-36" asChild><Link href={row.href}>{row.action}</Link></Button>
          </li>
        ))}
      </ol>
      {rows.length > VISIBLE_ITEMS && !showAll ? (
        <div className="border-t border-slate-200 p-3 text-center">
          <Button variant="ghost" onClick={() => setShowAll(true)}>Toon alle {rows.length} zaken</Button>
        </div>
      ) : null}
    </div>
  );
}

function SectionHeading({ id, title, href, link }: { id: string; title: string; href: string; link: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="text-xl font-semibold tracking-tight text-slate-900">{title}</h2>
      <Link href={href} className="text-sm font-medium text-brand-600 underline underline-offset-4 hover:text-brand-800">{link}</Link>
    </div>
  );
}

function Objectives({ objectives, today, canWrite, className }: {
  objectives: CockpitData["objectives"];
  today: string;
  canWrite: boolean;
  className?: string;
}) {
  const { planned, withoutDate } = objectives;
  const shown = planned.slice(0, VISIBLE_ITEMS);
  const { todayPosition, position, ticks } = buildTimeline(shown, today);
  const goals = (count: number) => `${count} ${count === 1 ? "doel" : "doelen"}`;
  const rest: string[] = [];
  if (planned.length > shown.length) rest.push(`${goals(planned.length - shown.length)} met een latere streefdatum`);
  if (withoutDate > 0) rest.push(`${goals(withoutDate)} zonder streefdatum`);

  return (
    <section aria-labelledby="koers-titel" className={className}>
      <SectionHeading id="koers-titel" title="Koers" href="/strategie" link="Alle doelen" />
      {shown.length === 0 ? (
        <div className="border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">
            {withoutDate > 0
              ? "Je actieve doelen hebben nog geen streefdatum. Met een datum verschijnen ze hier op de tijdlijn."
              : "Er zijn nog geen actieve doelen. Doelen met een streefdatum verschijnen hier op de tijdlijn."}
          </p>
          {canWrite ? <Button variant="outline" className="mt-4" asChild><Link href="/strategie">Naar doelen</Link></Button> : null}
        </div>
      ) : (
        <>
          <div aria-hidden="true" className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 text-xs text-slate-500 sm:grid">
            <div className="relative col-start-2 h-6">
              <span className="absolute -translate-x-1/4 font-semibold text-amber-800" style={{ left: `${todayPosition}%` }}>vandaag</span>
              {ticks.map((tick) => (
                <span key={tick.day} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${tick.position}%` }}>
                  {formatDay(tick.day, { month: "short", year: "numeric" })}
                </span>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {shown.map((objective) => {
              const late = objective.targetDay < today;
              return (
                <li key={objective.id} className="grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
                  <div className="py-3">
                    <p className="font-medium text-slate-900">{objective.title}</p>
                    <p className={cn("text-sm", late ? "text-red-700" : "text-slate-500")}>
                      {fullDate(objective.targetDay)}{late ? ", verlopen" : ""}
                    </p>
                  </div>
                  <div aria-hidden="true" className="relative hidden sm:block">
                    <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-slate-200" />
                    <span className="absolute -inset-y-px w-0.5 bg-marker" style={{ left: `${todayPosition}%` }} />
                    <span
                      className={cn("absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full", late ? "bg-red-700" : "bg-brand-600")}
                      style={{ left: `${position(objective.targetDay)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {rest.length > 0 ? <p className="mt-3 text-sm text-slate-500">Daarnaast: {rest.join(" en ")}.</p> : null}
        </>
      )}
    </section>
  );
}

function AskBoard({ board }: { board: CockpitData["board"] }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [selected, setSelected] = useState(() => board.agents.map((agent) => agent.key));
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (selected.length === 0) {
      toast.error("Kies minimaal één boardlid");
      return;
    }
    setSaving(true);
    try {
      const meeting = await apiFetch<{ id: string }>("/api/meetings", {
        method: "POST",
        body: JSON.stringify({ question, agentKeys: selected }),
      });
      toast.success("Vergadering aangemaakt");
      router.push(`/vergadering/${meeting.id}`);
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Aanmaken mislukt");
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="vraag-titel" className="rounded-xl bg-brand-600 p-6 text-white">
      <h2 id="vraag-titel" className="text-xl font-semibold tracking-tight">Leg een vraag voor aan je managementteam</h2>
      <form onSubmit={submit} className="mt-4 grid gap-3">
        <label htmlFor="cockpit-vraag" className="text-sm text-brand-100">Je vraag</label>
        <Textarea
          id="cockpit-vraag"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Hoe verbeteren we onze cashflow het komende kwartaal?"
          required
        />
        <fieldset className="flex flex-wrap gap-x-5">
          <legend className="sr-only">Deelnemende boardleden</legend>
          {board.agents.map((agent) => (
            <label key={agent.key} className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-brand-300"
                checked={selected.includes(agent.key)}
                onChange={() => setSelected((current) =>
                  current.includes(agent.key) ? current.filter((key) => key !== agent.key) : [...current, agent.key],
                )}
              />
              {agent.name}
            </label>
          ))}
        </fieldset>
        {board.configured ? null : (
          <p className="text-sm text-brand-100">
            De AI-provider is nog niet geconfigureerd. Je vraag wordt vastgelegd, maar het team kan nog geen advies geven.
          </p>
        )}
        <Button type="submit" variant="outline" className="justify-self-start" disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : null}Vergadering aanmaken
        </Button>
      </form>
    </section>
  );
}

function Money({ money, year, className }: { money: CockpitData["money"]; year: string; className?: string }) {
  const invoices = (count: number) => `${count} ${count === 1 ? "factuur" : "facturen"}`;
  return (
    <section aria-labelledby="geld-titel" className={className}>
      <SectionHeading id="geld-titel" title="Geld" href="/administratie" link="Naar administratie" />
      <dl className="grid gap-5 border-t border-slate-200 pt-4 sm:grid-cols-3">
        <Figure label="Openstaand" value={formatCurrency(money.openCents)} hint={invoices(money.openCount)} />
        <Figure label="Waarvan te laat" value={formatCurrency(money.overdueCents)} hint={invoices(money.overdueCount)} late={money.overdueCount > 0} />
        <Figure label={`Ontvangen in ${year}`} value={formatCurrency(money.receivedThisYearCents)} hint="op betaalde facturen" />
      </dl>
      <p className="mt-4 text-sm text-slate-500">Bedragen zijn inclusief btw en na aftrek van creditnota’s.</p>
    </section>
  );
}

function Figure({ label, value, hint, late = false }: { label: string; value: string; hint: string; late?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900">{value}</dd>
      <dd className={cn("text-sm", late ? "text-red-700" : "text-slate-500")}>{hint}</dd>
    </div>
  );
}

function LatestDecision({ decision }: { decision: CockpitData["latestDecision"] }): ReactNode {
  return (
    <section aria-labelledby="besluit-titel">
      <SectionHeading id="besluit-titel" title="Laatste besluit" href="/strategie" link="Besluitlogboek" />
      <div className="border-t border-slate-200 pt-4">
        {decision ? (
          <>
            <p className="font-medium text-slate-900">{decision.title}</p>
            <p className="mt-1 line-clamp-4 text-sm text-slate-600">{decision.decision}</p>
            <p className="mt-1 text-sm text-slate-500">Besloten op {fullDate(decision.decidedAt)}</p>
          </>
        ) : (
          <p className="text-sm text-slate-600">Er zijn nog geen besluiten vastgelegd.</p>
        )}
      </div>
    </section>
  );
}

function CockpitSkeleton() {
  return (
    <div role="status" className="grid gap-10">
      <span className="sr-only">Cockpit laden…</span>
      <div>
        <div className="h-6 w-40 rounded bg-brand-500" />
        <div className="mb-6 mt-2 h-10 w-80 max-w-full rounded bg-brand-500" />
        <Skeleton className="h-64" />
      </div>
      <Skeleton className="h-56" />
    </div>
  );
}
