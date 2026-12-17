/** Calendar days as "YYYY-MM-DD", computed in UTC so day math never drifts with DST. */
export type Day = string;

export function localToday(now: Date = new Date()): Day {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function toUtc(day: Day): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(day: Day, amount: number): Day {
  return new Date(toUtc(day) + amount * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function formatDay(day: Day): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatShortDay(day: Day): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

const MONTH_NAMES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** "Diciembre", or "Diciembre 2025" when the day is not in today's year. */
export function formatMonth(day: Day, today: Day): string {
  const [y, m] = day.split("-").map(Number);
  return y === Number(today.slice(0, 4)) ? MONTH_NAMES[m - 1] : `${MONTH_NAMES[m - 1]} ${y}`;
}

export function relativeDue(today: Day, due: Day): string {
  const diff = daysBetween(today, due);
  if (diff === 0) return "vence hoy";
  if (diff === 1) return "vence mañana";
  if (diff > 1) return `vence en ${diff} días`;
  if (diff === -1) return "venció ayer";
  return `venció hace ${-diff} días`;
}

export function greetingFor(hour: number): string {
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}
