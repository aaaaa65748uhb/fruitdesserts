import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { DB } from './db.ts';
import { DEFAULT_SETTINGS, HOMEWORK_STATUSES, LESSON_STATUSES, LIST_MAX, METHODS, type Notification, type Settings } from '../shared/types.ts';
import { isValidTimezone, nowIn } from '../shared/time.ts';

export interface Teacher { id: string; name: string; email: string; timezone: string; settings: Settings }

declare module 'fastify' {
  interface FastifyRequest { teacher: Teacher; sid: string }
}

export interface App {
  http: FastifyInstance;
  db: DB;
  now: () => Date;
  /** Something that affects reminders changed; re-plan the next wake-up. */
  poke: () => void;
  /** Shows new reminders outside the app too, where that is possible. */
  deliver: (teacherId: string, fresh: Notification[]) => void;
  vapid: { publicKey: string; privateKey: string };
  pushHosts: RegExp;
}

export class HttpError extends Error {
  status: number;
  code: string;
  extra: object;
  constructor(status: number, message: string, code = 'error', extra: object = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
export const notFound = (what: string) => new HttpError(404, `${what} לא נמצא. ייתכן שנמחק.`, 'not_found');

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data ?? {});
  if (r.success) return r.data;
  const issue = r.error.issues[0]!;
  const custom = /[א-ת]/.test(issue.message) ? issue.message : 'אחד השדות לא תקין. כדאי לבדוק ולנסות שוב.';
  throw new HttpError(400, custom, 'invalid', { field: issue.path.join('.') });
}

export const today = (app: App, t: Teacher) => nowIn(t.timezone, app.now()).date;

export const withDefaults = (s: unknown): Settings => ({ ...DEFAULT_SETTINGS, ...(s as Partial<Settings>) });

/* Field schemas shared by the routes, the backup format and the settings. */
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
export const f = {
  id: z.uuid('מזהה לא תקין'),
  limit: z.coerce.number().int().min(1).max(LIST_MAX).default(LIST_MAX),
  date: z.string().refine((v) => isDate(v) && v >= '1990-01-01' && v <= '2100-12-31', 'התאריך לא תקין'),
  min: z.number().int().min(0, 'השעה לא תקינה').max(1439, 'השעה לא תקינה'),
  duration: z.number().int().min(5, 'משך השיעור צריך להיות בין 5 דקות ל־12 שעות').max(720, 'משך השיעור צריך להיות בין 5 דקות ל־12 שעות'),
  price: z.number().int().min(0, 'המחיר לא תקין').max(100_000_00, 'המחיר גבוה מדי'),
  amount: z.number().int().min(1, 'הסכום צריך להיות גדול מאפס').max(1_000_000_00, 'הסכום גבוה מדי'),
  method: z.enum(METHODS),
  lessonStatus: z.enum(LESSON_STATUSES),
  homeworkStatus: z.enum(HOMEWORK_STATUSES),
  name: z.string().trim().min(1, 'חסר שם').max(120, 'השם ארוך מדי'),
  phone: z.string().trim().max(30, 'מספר הטלפון ארוך מדי').refine((v) => /^[\d\s()+*#.-]*$/.test(v), 'מספר הטלפון לא תקין'),
  email: z.string().trim().max(200).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'כתובת האימייל לא תקינה'),
  short: z.string().trim().max(200, 'הטקסט ארוך מדי'),
  long: z.string().trim().max(5000, 'הטקסט ארוך מדי (עד 5,000 תווים)'),
  timezone: z.string().refine(isValidTimezone, 'אזור הזמן לא מוכר'),
};

export const settingsSchema = z.object({
  default_price: f.price,
  default_duration: f.duration,
  lesson_reminder_min: z.number().int().min(5).max(1440).nullable(),
  payment_reminder_days: z.number().int().min(0).max(90).nullable(),
  homework_reminder: z.boolean(),
  daily_reminder_min: f.min,
  payment_details: z.string().trim().max(500, 'הטקסט ארוך מדי'),
});

export const idParam = (params: unknown) => parse(z.object({ id: f.id }), params).id;

/** Free text -> a safe ILIKE pattern. */
export const like = (q: string) => `%${q.trim().replace(/[\\%_]/g, '\\$&')}%`;

/** Builds a WHERE clause with numbered parameters. $1 is always the teacher. */
export function where(teacherId: string) {
  const params: unknown[] = [teacherId];
  const parts: string[] = [];
  return {
    params,
    /** `?` in the condition stands for the value. */
    add(cond: string, value: unknown) {
      params.push(value);
      parts.push(cond.replaceAll('?', `$${params.length}`));
    },
    raw(cond: string) { parts.push(cond); },
    get sql() { return parts.length ? ` and ${parts.join(' and ')}` : ''; },
  };
}
