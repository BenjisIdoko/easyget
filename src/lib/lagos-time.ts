const LAGOS_TZ = "Africa/Lagos";

/**
 * Start of the current Africa/Lagos calendar day (00:00 WAT, UTC+1) as a UTC ISO timestamp.
 * Nigeria does not observe daylight saving time, so +01:00 is always accurate.
 */
export function lagosDayStartIso(now: Date = new Date()): string {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: LAGOS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${ymd}T00:00:00+01:00`).toISOString();
}

/** Short label for today in Lagos, e.g. "Tue, 1 Dec". */
export function formatLagosDayLabel(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: LAGOS_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(now);
}

/** Short date & time in Lagos, e.g. "1 Dec, 14:25". */
export function formatLagosDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: LAGOS_TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
