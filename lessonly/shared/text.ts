import type { Homework, HomeworkStatus, Lesson, LessonStatus, Method, PayStatus } from './types.ts';
import { dayName, fmtDate, fmtMin } from './time.ts';

export const STATUS_LABEL: Record<LessonStatus, string> = {
  scheduled: 'מתוכנן', completed: 'התקיים', no_show: 'לא התקיים', cancelled: 'בוטל',
};
export const HOMEWORK_LABEL: Record<HomeworkStatus, string> = { pending: 'ממתין', submitted: 'הוגש', reviewed: 'נבדק' };
export const METHOD_LABEL: Record<Method, string> = {
  cash: 'מזומן', bit: 'Bit', paybox: 'PayBox', transfer: 'העברה בנקאית', card: 'אשראי', other: 'אחר',
};
export const PAY_LABEL: Record<PayStatus, string> = { none: 'ללא חיוב', unpaid: 'לא שולם', partial: 'שולם חלקית', paid: 'שולם' };

const plain = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 2 });
/** 15050 -> ₪150.5 */
export const money = (agorot: number) => `${agorot < 0 ? '-' : ''}₪${plain.format(Math.abs(agorot) / 100)}`;

/** "150" / "1,250.50" -> agorot, or null when it is not a valid amount. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[₪,\s]/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** 050-123 4567 -> 972501234567, the form wa.me expects. */
export function whatsappPhone(phone: string): string | null {
  const plus = phone.trim().startsWith('+');
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (!plus && d.startsWith('0')) d = `972${d.slice(1)}`;
  if (d.startsWith('9720')) d = `972${d.slice(4)}`;
  return d.length >= 9 && d.length <= 15 ? d : null;
}

export function whatsappUrl(phone: string, text: string): string {
  const p = whatsappPhone(phone);
  return `https://wa.me/${p ?? ''}?text=${encodeURIComponent(text)}`;
}

export const count = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
/** "From 2 students": Hebrew joins the word to a number with a hyphen. */
export const fromStudents = (n: number) => (n === 1 ? 'מתלמיד אחד' : `מ־${n} תלמידים`);
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

export interface SummaryParts { topics: boolean; improve: boolean; notes: boolean; homework: boolean; payment: boolean }

export function lessonSummary(l: Lesson, homework: Homework[], teacher: string, on: SummaryParts): string {
  const out = [`*סיכום שיעור${l.subject ? ` ב${l.subject}` : ''} – ${l.student_name}*`, `${dayName(l.date)}, ${fmtDate(l.date)}`];
  const block = (title: string, text: string) => { if (text.trim()) out.push('', `*${title}*`, text.trim()); };
  block('מה למדנו', l.learned);
  if (on.topics) block('נושאים', l.topics);
  if (on.improve) block('לחיזוק ולתרגול', l.improve);
  if (on.notes) block('הערות', l.notes);
  if (on.homework) {
    for (const h of homework) block('שיעורי בית', h.details + (h.due_on ? `\nלהגשה: ${dayName(h.due_on)}, ${fmtDate(h.due_on)}` : ''));
  }
  if (on.payment && l.charge > 0) {
    block('תשלום', l.pay_status === 'paid' ? `התקבל, תודה (${money(l.charge)})` : `לתשלום: ${money(l.charge - l.paid)}`);
  }
  out.push('', teacher);
  return out.join('\n');
}

export function paymentReminder(student: string, debt: number, lessons: Lesson[], details: string, teacher: string): string {
  const open = lessons.filter((l) => l.billable && l.paid < l.charge);
  const out = [`שלום ${firstName(student)},`, `תזכורת לגבי תשלום פתוח בסך ${money(debt)}${open.length ? ` עבור ${count(open.length, 'שיעור אחד', 'שיעורים')}:` : '.'}`];
  for (const l of open.slice(0, 12)) out.push(`• ${fmtDate(l.date)} – ${money(l.charge - l.paid)}${l.pay_status === 'partial' ? ' (יתרה)' : ''}`);
  if (open.length > 12) out.push(`• ועוד ${open.length - 12}`);
  if (details.trim()) out.push('', details.trim());
  out.push('', 'תודה רבה,', teacher);
  return out.join('\n');
}

export function homeworkReminder(student: string, items: Homework[], teacher: string): string {
  const out = [`שלום ${firstName(student)},`, 'תזכורת לשיעורי הבית:'];
  for (const h of items) out.push(`• ${h.details}${h.due_on ? ` (להגשה עד ${fmtDate(h.due_on)})` : ''}`);
  out.push('', 'בהצלחה,', teacher);
  return out.join('\n');
}

export function lessonReminder(l: Lesson, teacher: string): string {
  return [`שלום ${firstName(l.student_name)},`, `תזכורת לשיעור${l.subject ? ` ב${l.subject}` : ''} ב${dayName(l.date)}, ${fmtDate(l.date)}, בשעה ${fmtMin(l.start_min)}.`, '', 'להתראות,', teacher].join('\n');
}
