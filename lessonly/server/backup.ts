import { z } from 'zod';
import type { Q } from './db.ts';
import { type App, f, HttpError, idParam, notFound, parse, settingsSchema, type Teacher, today } from './http.ts';
import { buildReport } from './routes/overview.ts';
import * as read from './read.ts';
import { workbook, type Sheet } from './xlsx.ts';
import { HOMEWORK_LABEL, METHOD_LABEL, PAY_LABEL, STATUS_LABEL } from '../shared/text.ts';
import { MONTHS, nowIn, fmtMin } from '../shared/time.ts';

const text = z.string().max(5000);
const stamp = z.iso.datetime({ offset: true });

const backupSchema = z.object({
  app: z.literal('lessonly', 'זה לא קובץ גיבוי של Lessonly.'),
  version: z.literal(1, 'קובץ הגיבוי נוצר בגרסה אחרת של Lessonly.'),
  created_at: stamp,
  /** Whose diary it is. Missing in older files. */
  name: f.name.optional(),
  settings: settingsSchema.partial(),
  students: z.array(z.object({
    id: f.id, name: f.name, phone: f.phone, email: z.string().max(200), subject: f.short, price: f.price, duration: f.duration,
    notes: text, archived: z.boolean(), created_at: stamp,
  })).max(20_000),
  lessons: z.array(z.object({
    id: f.id, student_id: f.id, date: f.date, start_min: f.min, duration: f.duration, price: f.price, status: f.lessonStatus,
    billable: z.boolean(), status_reason: z.string().max(200), learned: text, topics: text, improve: text, notes: text,
    documented_at: stamp.nullable(), series_id: f.id.nullable(), created_at: stamp,
  })).max(200_000),
  payments: z.array(z.object({
    id: f.id, student_id: f.id, lesson_id: f.id.nullable(), amount: f.amount, method: f.method, paid_on: f.date, note: z.string().max(200), created_at: stamp,
  })).max(200_000),
  homework: z.array(z.object({
    id: f.id, student_id: f.id, lesson_id: f.id.nullable(), details: text, given_on: f.date, due_on: f.date.nullable(), status: f.homeworkStatus,
    submitted_on: f.date.nullable(), reviewed_on: f.date.nullable(), grade: z.string().max(40), feedback: text, created_at: stamp,
  })).max(200_000),
  student_notes: z.array(z.object({ id: f.id, student_id: f.id, date: f.date, text, created_at: stamp })).max(200_000),
});
type Backup = z.infer<typeof backupSchema>;

const TABLES = ['students', 'lessons', 'payments', 'homework', 'student_notes'] as const;
const COLUMNS = Object.fromEntries(TABLES.map((t) => [t, Object.keys((backupSchema.shape[t] as z.ZodArray<z.ZodObject>).element.shape)]));

async function dump(q: Q, t: Teacher, now: Date): Promise<Backup> {
  const out: any = { app: 'lessonly', version: 1, created_at: now.toISOString(), name: t.name, settings: t.settings };
  for (const table of TABLES) out[table] = await q.query(`select ${COLUMNS[table]!.join(', ')} from ${table} where teacher_id = $1 order by created_at, id`, [t.id]);
  return JSON.parse(JSON.stringify(out));
}

const countOf = (b: Backup) => Object.fromEntries(TABLES.map((t) => [t, b[t].length]));

async function snapshot(q: Q, t: Teacher, now: Date, kind: 'auto' | 'before_restore') {
  const data = await dump(q, t, now);
  if (!data.students.length) return;
  await q.query('insert into snapshots (teacher_id, kind, data, counts, created_at) values ($1,$2,$3,$4::jsonb,$5)',
    [t.id, kind, JSON.stringify(data), JSON.stringify(countOf(data)), now.toISOString()]);
  await q.query(`delete from snapshots where teacher_id = $1 and kind = $2 and id not in
    (select id from snapshots where teacher_id = $1 and kind = $2 order by created_at desc limit $3)`, [t.id, kind, kind === 'auto' ? 7 : 3]);
}

/** One copy per day of use, the last seven kept: a safety net against an accidental delete. */
export async function ensureDailySnapshot(app: App, t: Teacher) {
  const last = (await app.db.query(`select created_at from snapshots where teacher_id = $1 and kind = 'auto' order by created_at desc limit 1`, [t.id]))[0];
  if (last && app.now().getTime() - new Date(last.created_at).getTime() < 20 * 3600_000) return;
  await snapshot(app.db, t, app.now(), 'auto');
}

async function restore(app: App, t: Teacher, b: Backup) {
  // Fresh ids: the same file can be loaded into another account on this server.
  const ids = new Map<string, string>();
  const fresh = (id: string | null) => {
    if (id === null) return null;
    if (!ids.has(id)) ids.set(id, crypto.randomUUID());
    return ids.get(id)!;
  };
  const owner = new Map(b.lessons.map((l) => [l.id, l.student_id]));
  const known = new Set(b.students.map((s) => s.id));
  for (const table of TABLES.slice(1)) {
    for (const r of b[table] as { student_id: string; lesson_id?: string | null }[]) {
      if (!known.has(r.student_id) || (r.lesson_id && owner.get(r.lesson_id) !== r.student_id)) {
        throw new HttpError(400, 'קובץ הגיבוי פגום: יש בו רשומה ששייכת לתלמיד או לשיעור שלא קיימים. לא בוצע שינוי.', 'broken_backup');
      }
    }
  }
  await app.db.tx(async (q) => {
    await snapshot(q, t, app.now(), 'before_restore');
    await q.query('delete from students where teacher_id = $1', [t.id]);
    for (const table of TABLES) {
      const cols = COLUMNS[table]!;
      const rows = (b[table] as Record<string, any>[]).map((r) => {
        const n: Record<string, any> = { ...r, id: fresh(r.id) };
        for (const k of ['student_id', 'lesson_id', 'series_id']) if (k in r) n[k] = fresh(r[k]);
        if (table === 'lessons') n.billable = r.status === 'completed' || (r.status !== 'scheduled' && r.billable);
        return n;
      });
      for (let i = 0; i < rows.length; i += 500) {
        await q.query(
          `insert into ${table} (teacher_id, ${cols.join(', ')}) select $1, ${cols.map((c) => `r.${c}`).join(', ')} from jsonb_populate_recordset(null::${table}, $2::jsonb) r`,
          [t.id, JSON.stringify(rows.slice(i, i + 500))]);
      }
    }
    await q.query('update teachers set settings = $2::jsonb where id = $1', [t.id, JSON.stringify({ ...t.settings, ...b.settings })]);
  });
  app.poke();
  return countOf(b);
}

export function backupRoutes(app: App) {
  const { http, db } = app;
  const big = { bodyLimit: 60 * 1024 * 1024 };

  http.get('/api/backup', async (req, reply) => {
    const t = req.teacher;
    reply.header('content-disposition', `attachment; filename="lessonly-backup-${today(app, t)}.json"`).type('application/json; charset=utf-8');
    return JSON.stringify(await dump(db, t, app.now()), null, 1);
  });

  http.post('/api/restore', big, async (req) => {
    const r = backupSchema.safeParse(req.body);
    if (!r.success) {
      const m = r.error.issues[0]!.message;
      throw new HttpError(400, /[א-ת]/.test(m) ? m : 'קובץ הגיבוי פגום או לא שלם. לא בוצע שינוי.', 'broken_backup');
    }
    return { ok: true, counts: await restore(app, req.teacher, r.data) };
  });

  http.get('/api/snapshots', (req) => db.query('select id, kind, counts, created_at from snapshots where teacher_id = $1 order by created_at desc', [req.teacher.id]));

  const load = async (teacherId: string, id: string) => {
    const s = (await db.query('select data, created_at from snapshots where teacher_id = $1 and id = $2', [teacherId, id]))[0];
    if (!s) throw notFound('הגיבוי');
    return s;
  };
  http.get('/api/snapshots/:id', async (req, reply) => {
    const s = await load(req.teacher.id, idParam(req.params));
    const day = nowIn(req.teacher.timezone, new Date(s.created_at)).date;
    reply.header('content-disposition', `attachment; filename="lessonly-backup-${day}.json"`).type('application/json; charset=utf-8');
    return s.data;
  });
  http.post('/api/snapshots/:id/restore', async (req) => {
    const s = await load(req.teacher.id, idParam(req.params));
    return { ok: true, counts: await restore(app, req.teacher, backupSchema.parse(JSON.parse(s.data))) };
  });

  http.get('/api/export.xlsx', async (req, reply) => {
    const t = req.teacher;
    const day = nowIn(t.timezone, app.now());
    const b = parse(z.object({ year: z.coerce.number().int().min(1990).max(2100).optional(), month: z.coerce.number().int().min(1).max(12).optional() }), req.query);
    const from = b.year ? `${b.year}-${String(b.month ?? 1).padStart(2, '0')}-01` : '1990-01-01';
    const to = b.year ? `${b.year}-${String(b.month ?? 12).padStart(2, '0')}-31` : '2100-12-31';
    // A string comparison, so "31" is safe for every month.
    const range = [t.id, from, to];
    const year = b.year ?? Number(day.date.slice(0, 4));
    const [report, students, lessons, payments, homework] = await Promise.all([
      buildReport(db, t.id, year, b.month ?? null),
      read.students(db, [t.id, day.date, day.min], 'order by s.archived, s.name'),
      read.lessons(db, range, 'and l.date::text between $2 and $3 order by l.date, l.start_min'),
      read.payments(db, range, 'and p.paid_on::text between $2 and $3 order by p.paid_on, p.created_at'),
      read.homework(db, [t.id, day.date, from, to], 'and h.given_on::text between $3 and $4 order by h.given_on, h.created_at'),
    ]);
    const sheets: Sheet[] = [
      {
        name: `סיכום ${year}`,
        columns: [{ title: 'חודש', width: 14 }, { title: 'הכנסות שהתקבלו', width: 18, type: 'money' }, { title: 'שווי שיעורים', width: 16, type: 'money' }, { title: 'שיעורים שהתקיימו', width: 18 }, { title: 'בוטלו / לא התקיימו', width: 20 }, { title: 'תלמידים', width: 12 }],
        rows: [
          ...report.months.filter((m) => !b.month || m.month === b.month).map((m) => [MONTHS[m.month - 1]!, m.received, m.value, m.completed, m.missed, m.students]),
          ...(b.month ? [] : [['סה״כ', report.totals.received, report.totals.value, report.totals.completed, report.totals.missed, report.totals.students]]),
        ],
        totalRow: !b.month,
      },
      {
        name: 'שיעורים',
        columns: [{ title: 'תאריך', width: 12, type: 'date' }, { title: 'שעה', width: 8 }, { title: 'תלמיד', width: 22 }, { title: 'מקצוע', width: 16 }, { title: 'דקות', width: 8 }, { title: 'סטטוס', width: 12 }, { title: 'מחיר', width: 10, type: 'money' }, { title: 'לחיוב', width: 10, type: 'money' }, { title: 'שולם', width: 10, type: 'money' }, { title: 'מצב תשלום', width: 14 }, { title: 'מה למדנו', width: 40 }, { title: 'נושאים', width: 30 }, { title: 'לשיפור', width: 30 }, { title: 'הערות', width: 30 }],
        rows: lessons.map((l) => [l.date, fmtMin(l.start_min), l.student_name, l.subject, l.duration, STATUS_LABEL[l.status], l.price, l.billable ? l.charge : 0, l.paid, l.billable || l.paid ? PAY_LABEL[l.pay_status] : '', l.learned, l.topics, l.improve, l.notes]),
      },
      {
        name: 'תשלומים',
        columns: [{ title: 'התקבל בתאריך', width: 14, type: 'date' }, { title: 'תלמיד', width: 22 }, { title: 'סכום', width: 12, type: 'money' }, { title: 'אמצעי תשלום', width: 16 }, { title: 'עבור שיעור', width: 14, type: 'date' }, { title: 'הערה', width: 30 }],
        rows: payments.map((p) => [p.paid_on, p.student_name, p.amount, METHOD_LABEL[p.method], p.lesson_date, p.note]),
      },
      {
        name: 'חובות פתוחים',
        columns: [{ title: 'תלמיד', width: 22 }, { title: 'טלפון', width: 16 }, { title: 'חוב', width: 12, type: 'money' }, { title: 'שיעורים פתוחים', width: 16 }, { title: 'מתאריך', width: 12, type: 'date' }],
        rows: report.debts.map((d) => [d.student_name, d.student_phone, d.debt, d.lessons, d.since]),
      },
      {
        name: 'שיעורי בית',
        columns: [{ title: 'ניתן בתאריך', width: 13, type: 'date' }, { title: 'תלמיד', width: 22 }, { title: 'משימה', width: 44 }, { title: 'להגשה', width: 12, type: 'date' }, { title: 'סטטוס', width: 10 }, { title: 'ציון', width: 10 }, { title: 'הערות', width: 30 }],
        rows: homework.map((h) => [h.given_on, h.student_name, h.details, h.due_on, HOMEWORK_LABEL[h.status], h.grade, h.feedback]),
      },
      {
        name: 'תלמידים',
        columns: [{ title: 'שם', width: 22 }, { title: 'טלפון', width: 16 }, { title: 'אימייל', width: 26 }, { title: 'מקצוע', width: 16 }, { title: 'מחיר לשיעור', width: 13, type: 'money' }, { title: 'שיעורים שהתקיימו', width: 18 }, { title: 'חוב', width: 12, type: 'money' }, { title: 'זכות', width: 12, type: 'money' }, { title: 'מצב', width: 10 }, { title: 'הערות', width: 40 }],
        rows: students.map((s) => [s.name, s.phone, s.email, s.subject, s.price, s.lessons_done, s.debt, s.credit, s.archived ? 'בארכיון' : 'פעיל', s.notes]),
      },
    ];
    const period = b.year ? `-${b.year}${b.month ? `-${String(b.month).padStart(2, '0')}` : ''}` : '';
    reply.header('content-disposition', `attachment; filename="lessonly-report${period}.xlsx"`).type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return workbook(sheets);
  });
}
