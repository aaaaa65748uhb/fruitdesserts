import { z } from 'zod';
import { type App, f, idParam, like, notFound, parse, today, where } from '../http.ts';
import * as read from '../read.ts';
import { insertPayment } from './lessons.ts';

export function paymentRoutes(app: App) {
  const { http, db } = app;

  http.get('/api/payments', async (req) => {
    const b = parse(z.object({
      from: f.date.optional(), to: f.date.optional(), student: f.id.optional(), method: f.method.optional(), q: z.string().max(200).optional(), id: f.id.optional(), limit: f.limit,
    }), req.query);
    const w = where(req.teacher.id);
    if (b.id) w.add('p.id = ?', b.id);
    if (b.from) w.add('p.paid_on >= ?', b.from);
    if (b.to) w.add('p.paid_on <= ?', b.to);
    if (b.student) w.add('p.student_id = ?', b.student);
    if (b.method) w.add('p.method = ?', b.method);
    if (b.q?.trim()) w.add('(s.name ilike ? or p.note ilike ?)', like(b.q));
    return read.payments(db, w.params, `${w.sql} order by p.paid_on desc, p.created_at desc limit ${b.limit}`);
  });

  http.get('/api/debts', (req) => read.debts(db, req.teacher.id));

  http.post('/api/payments', async (req) => {
    const t = req.teacher;
    const b = parse(z.object({
      student_id: f.id, lesson_id: f.id.nullable().default(null), amount: f.amount, method: f.method,
      paid_on: f.date.optional(), note: f.short.default(''), client_ref: z.string().min(8).max(64).nullable().default(null),
    }), req.body);
    return db.tx(async (q) => {
      if (!(await q.query('select 1 from students where teacher_id = $1 and id = $2', [t.id, b.student_id])).length) throw notFound('התלמיד');
      if (b.lesson_id && !(await q.query('select 1 from lessons where teacher_id = $1 and student_id = $2 and id = $3', [t.id, b.student_id, b.lesson_id])).length) throw notFound('השיעור');
      return { id: await insertPayment(q, t, { ...b, paid_on: b.paid_on ?? today(app, t) }) };
    });
  });

  http.patch('/api/payments/:id', async (req) => {
    const id = idParam(req.params);
    const b = parse(z.object({ amount: f.amount, method: f.method, paid_on: f.date, note: f.short }).partial(), req.body);
    await db.tx(async (q) => {
      const old = (await q.query('select * from payments where teacher_id = $1 and id = $2 for update', [req.teacher.id, id]))[0];
      if (!old) throw notFound('התשלום');
      const n = { ...old, ...b };
      await q.query('update payments set amount=$3, method=$4, paid_on=$5, note=$6 where teacher_id=$1 and id=$2', [req.teacher.id, id, n.amount, n.method, n.paid_on, n.note]);
    });
    return { ok: true };
  });

  http.delete('/api/payments/:id', async (req) => {
    const rows = await db.query('delete from payments where teacher_id = $1 and id = $2 returning id', [req.teacher.id, idParam(req.params)]);
    if (!rows.length) throw notFound('התשלום');
    return { ok: true };
  });
}

export function homeworkRoutes(app: App) {
  const { http, db } = app;
  const details = f.long.refine((v) => v !== '', 'חסר פירוט של שיעורי הבית');

  http.get('/api/homework', async (req) => {
    const b = parse(z.object({
      status: f.homeworkStatus.optional(), student: f.id.optional(), overdue: z.enum(['1']).optional(), q: z.string().max(200).optional(), id: f.id.optional(), limit: f.limit,
    }), req.query);
    const w = where(req.teacher.id);
    w.params.push(today(app, req.teacher));
    if (b.id) w.add('h.id = ?', b.id);
    if (b.status) w.add('h.status = ?', b.status);
    if (b.student) w.add('h.student_id = ?', b.student);
    if (b.overdue) w.raw(`h.status = 'pending' and h.due_on < $2::date`);
    if (b.q?.trim()) w.add('(s.name ilike ? or h.details ilike ? or h.feedback ilike ? or h.grade ilike ?)', like(b.q));
    // What needs attention first: handed in, then waiting by due date, then done.
    return read.homework(db, w.params, `${w.sql}
      order by case h.status when 'submitted' then 0 when 'pending' then 1 else 2 end,
        case when h.status = 'reviewed' then null else h.due_on end asc nulls last, h.given_on desc, h.created_at desc limit ${b.limit}`);
  });

  http.post('/api/homework', async (req) => {
    const t = req.teacher;
    const b = parse(z.object({ student_id: f.id, lesson_id: f.id.nullable().default(null), details, given_on: f.date.optional(), due_on: f.date.nullable().default(null) }), req.body);
    if (b.lesson_id && !(await db.query('select 1 from lessons where teacher_id = $1 and student_id = $2 and id = $3', [t.id, b.student_id, b.lesson_id])).length) throw notFound('השיעור');
    const rows = await db.query(`
      insert into homework (teacher_id, student_id, lesson_id, details, given_on, due_on)
      select $1, s.id, $3, $4, $5, $6 from students s where s.teacher_id = $1 and s.id = $2 returning id`,
      [t.id, b.student_id, b.lesson_id, b.details, b.given_on ?? today(app, t), b.due_on]);
    if (!rows.length) throw notFound('התלמיד');
    app.poke();
    return { id: rows[0].id };
  });

  http.patch('/api/homework/:id', async (req) => {
    const id = idParam(req.params);
    const day = today(app, req.teacher);
    const b = parse(z.object({ details, given_on: f.date, due_on: f.date.nullable(), status: f.homeworkStatus, grade: z.string().trim().max(40, 'הציון ארוך מדי'), feedback: f.long }).partial(), req.body);
    await db.tx(async (q) => {
      const old = (await q.query('select * from homework where teacher_id = $1 and id = $2 for update', [req.teacher.id, id]))[0];
      if (!old) throw notFound('המשימה');
      const n = { ...old, ...b };
      n.submitted_on = n.status === 'pending' ? null : (old.submitted_on ?? day);
      n.reviewed_on = n.status === 'reviewed' ? (old.reviewed_on ?? day) : null;
      await q.query(`
        update homework set details=$3, given_on=$4, due_on=$5, status=$6, submitted_on=$7, reviewed_on=$8, grade=$9, feedback=$10
        where teacher_id=$1 and id=$2`, [req.teacher.id, id, n.details, n.given_on, n.due_on, n.status, n.submitted_on, n.reviewed_on, n.grade, n.feedback]);
    });
    app.poke();
    return { ok: true };
  });

  http.delete('/api/homework/:id', async (req) => {
    const rows = await db.query('delete from homework where teacher_id = $1 and id = $2 returning id', [req.teacher.id, idParam(req.params)]);
    if (!rows.length) throw notFound('המשימה');
    return { ok: true };
  });
}
