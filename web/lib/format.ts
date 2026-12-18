export function formatCurrency(cents: number, currency = "EUR") {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency,
  }).format((cents || 0) / 100);
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value.length === 10 ? `${value}T12:00:00` : value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function toDateInputValue(value: string | Date = new Date()) {
  const date = typeof value === "string" ? new Date(value.length === 10 ? `${value}T12:00:00` : value) : value;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function eurosToCents(value: string | number) {
  const normalized = typeof value === "string" ? value.replace(",", ".") : value;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

export function centsToEuros(cents: number) {
  return (cents / 100).toFixed(2);
}

export function formatDuration(minutes: number | null) {
  if (minutes === null) return "Loopt";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours}u ${rest}m` : `${rest}m`;
}

export function elapsedMinutes(startTime: string, endTime = new Date()) {
  return Math.max(0, Math.floor((endTime.getTime() - new Date(startTime).getTime()) / 60000));
}
