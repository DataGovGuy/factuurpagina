import { daysBetween } from "./dates";

/** Opbouw van de cockpit. Client-safe: geen server-only imports. */

export type AgendaItem =
  | { kind: "invoice"; id: string; invoiceNumber: string; clientName: string; dueDay: string; daysLate: number; amountCents: number }
  | { kind: "objective"; id: string; title: string; targetDay: string }
  | { kind: "meeting"; id: string; question: string; createdAt: string }
  | { kind: "expenses"; count: number; totalCents: number; supplier: string | null };

export type CockpitObjective = { id: string; title: string; targetDay: string };

export type CockpitData = {
  organization: { id: string; name: string };
  canWrite: boolean;
  today: string;
  agenda: AgendaItem[];
  objectives: { planned: CockpitObjective[]; withoutDate: number };
  money: {
    openCents: number;
    openCount: number;
    overdueCents: number;
    overdueCount: number;
    receivedThisYearCents: number;
  };
  latestDecision: { id: string; title: string; decision: string; decidedAt: string } | null;
  board: { configured: boolean; agents: { key: string; name: string }[] };
};

const numberWords = ["", "Eén", "Twee", "Drie", "Vier", "Vijf", "Zes", "Zeven", "Acht", "Negen", "Tien", "Elf", "Twaalf"];

export function agendaHeading(count: number, canWrite: boolean) {
  if (count === 0) return canWrite ? "Er wacht niets op jou" : "Geen openstaande zaken";
  const subject = `${numberWords[count] ?? count} ${count === 1 ? "zaak" : "zaken"}`;
  if (!canWrite) return `${subject} ${count === 1 ? "vraagt" : "vragen"} aandacht`;
  return `${subject} ${count === 1 ? "wacht" : "wachten"} op jou`;
}

function addDays(day: string, days: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Tijdlijn voor doelen met een streefdatum: posities in procenten. Doelen van
 * langer dan 60 dagen geleden staan op de linkerrand, zodat één oud doel de
 * rest niet samendrukt.
 */
export function buildTimeline(objectives: CockpitObjective[], today: string) {
  const days = objectives.map((objective) => objective.targetDay).sort();
  const earliest = days[0] && days[0] < today ? days[0] : today;
  const start = addDays(earliest < addDays(today, -60) ? addDays(today, -60) : earliest, -10);
  const latest = days.at(-1) ?? today;
  const minimumEnd = addDays(today, 90);
  const last = latest > minimumEnd ? latest : minimumEnd;
  const end = addDays(last, Math.ceil(daysBetween(start, last) * 0.08));
  const span = daysBetween(start, end);
  const position = (day: string) => Math.min(100, Math.max(0, (daysBetween(start, day) / span) * 100));

  const months: string[] = [];
  const cursor = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  for (;;) {
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    const day = cursor.toISOString().slice(0, 10);
    if (day > end) break;
    months.push(day);
  }
  const step = Math.max(1, Math.ceil(months.length / 3));
  const todayPosition = position(today);
  const ticks = months
    .filter((_, index) => (index + 1) % step === 0)
    .map((day) => ({ day, position: position(day) }))
    .filter((tick) => tick.position - todayPosition > 22 && tick.position < 94);
  return { todayPosition, position, ticks };
}
