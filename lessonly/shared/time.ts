/** Lessons are stored as wall-clock time (date + minutes from midnight), so a
 *  weekly 17:00 lesson stays at 17:00 across daylight-saving changes. */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

export function nowIn(tz: string, at: Date = new Date()): { date: string; min: number } {
  const p: Record<string, string> = {};
  for (const part of formatter(tz).formatToParts(at)) p[part.type] = part.value;
  return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}

/** Wall-clock time in a zone -> absolute epoch milliseconds. */
export function zonedToEpoch(date: string, min: number, tz: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const wanted = Date.UTC(y!, m! - 1, d!, 0, min);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const seen = nowIn(tz, new Date(guess));
    const [sy, sm, sd] = seen.date.split('-').map(Number);
    guess += wanted - Date.UTC(sy!, sm! - 1, sd!, 0, seen.min);
  }
  return guess;
}

export function isValidTimezone(tz: string): boolean {
  try { formatter(tz); return true; } catch { return false; }
}

const toUtc = (date: string) => new Date(`${date}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((toUtc(a).getTime() - toUtc(b).getTime()) / 86400000);
}

/** 0 = Sunday. */
export const weekday = (date: string) => toUtc(date).getUTCDay();
export const startOfWeek = (date: string) => addDays(date, -weekday(date));
export const startOfMonth = (date: string) => `${date.slice(0, 7)}-01`;

export function addMonths(date: string, months: number): string {
  const [y, m] = date.split('-').map(Number);
  return toIso(new Date(Date.UTC(y!, m! - 1 + months, 1)));
}

export const endOfMonth = (date: string) => addDays(addMonths(date, 1), -1);

export const fmtMin = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function parseMin(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(text);
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return v >= 0 && v < 1440 ? v : null;
}

export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const MONTHS_SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
export const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

export const dayName = (date: string) => (weekday(date) === 6 ? 'שבת' : `יום ${DAYS[weekday(date)]}`);
/** 7.3.2026 */
export function fmtDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d}.${m}.${y}`;
}
/** 7 במרץ */
export function fmtDayMonth(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ב${MONTHS[m! - 1]}`;
}
/** יום שלישי, 7 במרץ */
export const fmtLong = (date: string) => `${dayName(date)}, ${fmtDayMonth(date)}`;

/** היום / מחר / אתמול / יום שלישי, 7 במרץ. The year appears only for far dates. */
export function fmtRelative(date: string, today: string): string {
  const d = diffDays(date, today);
  if (d === 0) return 'היום';
  if (d === 1) return 'מחר';
  if (d === -1) return 'אתמול';
  return date.slice(0, 4) === today.slice(0, 4) || Math.abs(d) < 180 ? fmtLong(date) : `${dayName(date)}, ${fmtDate(date)}`;
}
