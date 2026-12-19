/** Datumhulp op kalenderdagen in Nederlandse tijd. Vrij van server-only imports. */

const TIME_ZONE = "Europe/Amsterdam";

/** Kalenderdag (JJJJ-MM-DD) van een tijdstip in Nederlandse tijd. */
export function dayKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/** Aantal kalenderdagen van `from` tot `to` (beide JJJJ-MM-DD). */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
