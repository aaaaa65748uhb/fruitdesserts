import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Q } from '../db.ts';
import { type App, f, HttpError, idParam, like, notFound, parse, type Teacher, today, where } from '../http.ts';
import * as read from '../read.ts';
import { addDays, diffDays } from '../../shared/time.ts';
import type { Lesson, LessonDetail } from '../../shared/types.ts';

interface Slot { date: string; start_min: number; duration: number }

async function conflicts(q: Q, t: Teacher, slots: Slot[], ignore: string[]): Promise<Lesson[]> {
  return read.lessons(q, [t.id, slots.map((s) => s.date), slots.map((s) => s.start_min), slots.map((s) => s.duration), ignore], `
    and l.status in ('scheduled','completed') and l.id <> all($5::uuid[]) and exists (
      select 1 from unnest($2::date[], $3::int[], $4::int[]) as n(date, start_min, duration)
      where n.date = l.date and l.start_min < n.start_min + n.duration and n.start_min < l.start_min + l.duration
    ) order by l.date, l.start_min limit 5`);
}

async function rejectConflicts(q: Q, t: Teacher, slots: Slot[], ignore: string[] = []) {
  const found = await conflicts(q, t, slots, ignore);
  if (found.length) throw new HttpError(409, 'יש כבר שיעור אחר בזמן הזה.', 'conflict', { conflicts: found });
}

const one = async (q: Q, t: Teacher, id: string) => {
  const l = (await read.lessons(q, [t.id, id], 'and l.id = $2'))[0];
  if (!l) throw notFound('השיעור');
  return l;
};
/** Locks the row, so two devices saving the same lesson run one after the other. */
const lock = async (q: Q, t: Teacher, id: string) => {
  const l = (await q.query('select * from lessons where teacher_id = $1 and id = $2 for update', [t.id, id]))[0];
  if (!l) throw notFound('השיעור');
  return l;
};

const docs = { learned: f.long, topics: f.long, improve: f.long, notes: f.long };
const scope = z.enum(['one', 'following']).default('one');

export function lessonRoutes(app: App) {
  const { http, db } = app;

  http.get('/api/lessons', async (req) => {
    const b = parse(z.object({
      from: f.date.optional(), to: f.date.optional(), student: f.id.optional(), status: f.lessonStatus.optional(),
      pay: z.enum(['open', 'paid']).optional(), q: z.string().max(200).optional(), order: z.enum(['asc', 'desc']).default('asc'), limit: f.limit,
    }), req.query);
    const w = where(req.teacher.id);
    if (b.from) w.add('l.date >= ?', b.from);
    if (b.to) w.add('l.date <= ?', b.to);
    if (b.student) w.add('l.student_id = ?', b.student);
    if (b.status) w.add('l.status = ?', b.status);
    if (b.pay === 'open') w.raw('l.billable and g.paid < g.charge');
    if (b.pay === 'paid') w.raw('g.charge > 0 and g.paid >= g.charge');
    if (b.q?.trim()) w.add('(s.name ilike ? or l.learned ilike ? or l.topics ilike ? or l.improve ilike ? or l.notes ilike ?)', like(b.q));
    return read.lessons(db, w.params, `${w.sql} order by l.date ${b.order}, l.start_min ${b.order} limit ${b.limit}`);
  });

  http.get('/api/lessons/:id', async (req): Promise<LessonDetail> => {
    const t = req.teacher;
    const l = await one(db, t, idParam(req.params));
    const [payments, homework, extra] = await Promise.all([
      read.payments(db, [t.id, l.id], 'and p.lesson_id = $2 order by p.paid_on, p.created_at'),
      read.homework(db, [t.id, today(app, t), l.id], 'and h.lesson_id = $3 order by h.created_at'),
      db.query(`
        select b.credit - coalesce((select sum(g.paid) from lesson_ledger($1) g join lessons n on n.id = g.lesson_id
            where n.student_id = $2 and not n.billable), 0)::int as credit,
          (select p.method from payments p where p.student_id = $2 order by p.paid_on desc, p.created_at desc limit 1) as last_method,
          (select count(*) from lessons n where n.series_id = $3 and n.teacher_id = $1 and n.status = 'scheduled' and n.date > $4)::int as series_following,
          (select min(n.date) from lessons n where n.student_id = $2 and n.status = 'scheduled' and n.date > $4) as next_lesson_date
        from student_balances($1) b where b.student_id = $2`, [t.id, l.student_id, l.series_id, l.date]),
    ]);
    return { ...l, payments, homework, ...extra[0] };
  });

  http.post('/api/lessons', async (req) => {
    const t = req.teacher;
    const b = parse(z.object({
      student_id: f.id.optional(),
      new_student: z.object({ name: f.name, phone: f.phone.default(''), subject: f.short.default('') }).optional(),
      date: f.date, start_min: f.min, duration: f.duration, price: f.price,
      repeat: z.object({ every: z.union([z.literal(1), z.literal(2)]), count: z.number().int().min(2).max(60) }).optional(),
      force: z.boolean().default(false),
    }).refine((v) => v.student_id || v.new_student, 'צריך לבחור תלמיד'), req.body);
    const dates = Array.from({ length: b.repeat?.count ?? 1 }, (_, i) => addDays(b.date, i * 7 * (b.repeat?.every ?? 1)));
    const out = await db.tx(async (q) => {
      if (!b.force) await rejectConflicts(q, t, dates.map((date) => ({ date, start_min: b.start_min, duration: b.duration })));
      let student = b.student_id;
      if (student) {
        // Booking a lesson for an archived student brings them back.
        const s = await q.query('update students set archived = false where teacher_id = $1 and id = $2 returning id', [t.id, student]);
        if (!s.length) throw notFound('התלמיד');
      } else {
        const n = b.new_student!;
        student = (await q.query('insert into students (teacher_id, name, phone, subject, price, duration) values ($1,$2,$3,$4,$5,$6) returning id',
          [t.id, n.name, n.phone, n.subject, b.price, b.duration]))[0].id;
      }
      const rows = await q.query(`
        insert into lessons (teacher_id, student_id, date, start_min, duration, price, series_id)
        select $1, $2, d, $4, $5, $6, $7 from unnest($3::date[]) as d returning id, date`,
        [t.id, student, dates, b.start_min, b.duration, b.price, dates.length > 1 ? randomUUID() : null]);
      return { id: rows.find((r) => r.date === b.date)!.id, student_id: student, count: rows.length };
    });
    app.poke();
    return out;
  });

  http.patch('/api/lessons/:id', async (req) => {
    const t = req.teacher;
    const id = idParam(req.params);
    const b = parse(z.object({
      student_id: f.id.optional(), date: f.date.optional(), start_min: f.min.optional(), duration: f.duration.optional(), price: f.price.optional(),
      learned: docs.learned.optional(), topics: docs.topics.optional(), improve: docs.improve.optional(), notes: docs.notes.optional(),
      scope, force: z.boolean().default(false),
    }), req.body);
    const out = await db.tx(async (q) => {
      const old = await lock(q, t, id);
      const n = { ...old, ...Object.fromEntries(Object.entries(b).filter(([k, v]) => v !== undefined && k !== 'scope' && k !== 'force')) };
      const moved = n.date !== old.date || n.start_min !== old.start_min || n.duration !== old.duration;
      const shift = diffDays(n.date, old.date);
      const later = b.scope === 'following' && old.series_id
        ? await q.query(`select id, date from lessons where teacher_id = $1 and series_id = $2 and status = 'scheduled' and date > $3 and id <> $4 for update`, [t.id, old.series_id, old.date, id])
        : [];
      if (moved && !b.force && (old.status === 'scheduled' || old.status === 'completed')) {
        const slots = [n.date, ...later.map((l) => addDays(l.date, shift))].map((date) => ({ date, start_min: n.start_min, duration: n.duration }));
        await rejectConflicts(q, t, slots, [id, ...later.map((l) => l.id)]);
      }
      if (n.student_id !== old.student_id && !(await q.query('select 1 from students where teacher_id = $1 and id = $2', [t.id, n.student_id])).length) throw notFound('התלמיד');
      await q.query(`
        update lessons set student_id=$3, date=$4, start_min=$5, duration=$6, price=$7, learned=$8, topics=$9, improve=$10, notes=$11
        where teacher_id=$1 and id=$2`, [t.id, id, n.student_id, n.date, n.start_min, n.duration, n.price, n.learned, n.topics, n.improve, n.notes]);
      if (later.length) {
        await q.query('update lessons set date = date + $3::int, start_min=$4, duration=$5, price=$6 where teacher_id = $1 and id = any($2::uuid[])',
          [t.id, later.map((l) => l.id), shift, n.start_min, n.duration, n.price]);
      }
      return { ok: true, count: 1 + later.length };
    });
    app.poke();
    return out;
  });

  http.post('/api/lessons/:id/status', async (req) => {
    const t = req.teacher;
    const id = idParam(req.params);
    const b = parse(z.object({ status: f.lessonStatus, charge: z.boolean().default(false), reason: f.short.default(''), scope }), req.body);
    const out = await db.tx(async (q) => {
      const old = await lock(q, t, id);
      const billable = b.status === 'completed' || (b.status !== 'scheduled' && b.charge);
      await q.query('update lessons set status=$3, billable=$4, status_reason=$5 where teacher_id=$1 and id=$2', [t.id, id, b.status, billable, b.status === 'scheduled' || b.status === 'completed' ? '' : b.reason]);
      let count = 1;
      if (b.scope === 'following' && b.status === 'cancelled' && old.series_id) {
        count += (await q.query(`
          update lessons set status = 'cancelled', status_reason = $4 where teacher_id = $1 and series_id = $2 and status = 'scheduled' and date > $3 returning id`,
          [t.id, old.series_id, old.date, b.reason])).length;
      }
      return { ok: true, count };
    });
    app.poke();
    return out;
  });

  /** "סיום שיעור ותיעוד": diary, homework and payment, all or nothing. */
  http.post('/api/lessons/:id/finish', async (req) => {
    const t = req.teacher;
    const id = idParam(req.params);
    const b = parse(z.object({
      learned: docs.learned.default(''), topics: docs.topics.default(''), improve: docs.improve.default(''), notes: docs.notes.default(''),
      homework: z.object({ details: f.long.refine((v) => v !== '', 'חסר פירוט של שיעורי הבית'), due_on: f.date.nullable() }).nullable(),
      payment: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('full'), method: f.method }),
        z.object({ kind: z.literal('partial'), method: f.method, amount: f.amount, client_ref: z.string().min(8).max(64) }),
      ]).nullable(),
    }), req.body);
    await db.tx(async (q) => {
      const old = await lock(q, t, id);
      const day = today(app, t);
      await q.query(`
        update lessons set status='completed', billable=true, status_reason='', learned=$3, topics=$4, improve=$5, notes=$6, documented_at=coalesce(documented_at, $7)
        where teacher_id=$1 and id=$2`, [t.id, id, b.learned, b.topics, b.improve, b.notes, app.now().toISOString()]);

      const hw = (await q.query('select id, status from homework where teacher_id = $1 and lesson_id = $2 order by created_at limit 1', [t.id, id]))[0];
      if (b.homework && hw) await q.query('update homework set details = $2, due_on = $3 where id = $1', [hw.id, b.homework.details, b.homework.due_on]);
      else if (b.homework) {
        await q.query('insert into homework (teacher_id, student_id, lesson_id, details, given_on, due_on) values ($1,$2,$3,$4,$5,$6)',
          [t.id, old.student_id, id, b.homework.details, old.date, b.homework.due_on]);
      } else if (hw?.status === 'pending') await q.query('delete from homework where id = $1', [hw.id]);

      if (b.payment) {
        const l = await one(q, t, id);
        const amount = b.payment.kind === 'full' ? l.charge - l.paid : b.payment.amount;
        const ref = b.payment.kind === 'partial' ? b.payment.client_ref : null;
        if (amount > 0) await insertPayment(q, t, { student_id: old.student_id, lesson_id: id, amount, method: b.payment.method, paid_on: day, note: '', client_ref: ref });
      }
    });
    app.poke();
    return { ok: true };
  });

  /** Marks a lesson as paid: records exactly what is still missing. */
  http.post('/api/lessons/:id/pay', async (req) => {
    const t = req.teacher;
    const id = idParam(req.params);
    const b = parse(z.object({ method: f.method, paid_on: f.date.optional() }), req.body);
    return db.tx(async (q) => {
      await lock(q, t, id);
      const l = await one(q, t, id);
      const missing = l.charge - l.paid;
      if (missing > 0) await insertPayment(q, t, { student_id: l.student_id, lesson_id: id, amount: missing, method: b.method, paid_on: b.paid_on ?? today(app, t), note: '', client_ref: null });
      return { ok: true, amount: Math.max(0, missing) };
    });
  });

  /** Marks a lesson as not paid: removes the payments recorded for it. */
  http.post('/api/lessons/:id/unpay', async (req) => {
    const t = req.teacher;
    const id = idParam(req.params);
    return db.tx(async (q) => {
      await lock(q, t, id);
      const gone = await q.query('delete from payments where teacher_id = $1 and lesson_id = $2 returning amount', [t.id, id]);
      return { ok: true, removed: gone.length, still_covered: (await one(q, t, id)).paid };
    });
  });

  http.delete('/api/lessons/:id', async (req) => {
    const t = req.teacher;
    const id = idParam(req.params);
    const b = parse(z.object({ scope }), req.query);
    const count = await db.tx(async (q) => {
      const old = await lock(q, t, id);
      await q.query('delete from lessons where teacher_id = $1 and id = $2', [t.id, id]);
      if (b.scope !== 'following' || !old.series_id) return 1;
      return 1 + (await q.query(`delete from lessons where teacher_id = $1 and series_id = $2 and status = 'scheduled' and date > $3 returning id`, [t.id, old.series_id, old.date])).length;
    });
    app.poke();
    return { ok: true, count };
  });
}

export interface NewPayment { student_id: string; lesson_id: string | null; amount: number; method: string; paid_on: string; note: string; client_ref: string | null }

/** client_ref is made once per form, so a repeated send never records a payment twice. */
export async function insertPayment(q: Q, t: Teacher, p: NewPayment): Promise<string> {
  const rows = await q.query(`
    insert into payments (teacher_id, student_id, lesson_id, amount, method, paid_on, note, client_ref)
    values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (teacher_id, client_ref) do nothing returning id`,
    [t.id, p.student_id, p.lesson_id, p.amount, p.method, p.paid_on, p.note, p.client_ref]);
  return rows[0]?.id ?? (await q.query('select id from payments where teacher_id = $1 and client_ref = $2', [t.id, p.client_ref]))[0].id;
}
