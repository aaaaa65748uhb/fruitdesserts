import { z } from 'zod';
import { type App, f, idParam, like, notFound, parse, today, where } from '../http.ts';
import * as read from '../read.ts';
import { nowIn } from '../../shared/time.ts';
import type { StudentDetail } from '../../shared/types.ts';

const fields = {
  name: f.name, phone: f.phone, email: f.email, subject: f.short, price: f.price, duration: f.duration, notes: f.long,
};

export function studentRoutes(app: App) {
  const { http, db, now } = app;
  http.get('/api/students', async (req) => {
    const b = parse(z.object({
      q: z.string().max(200).optional(),
      show: z.enum(['active', 'archived', 'all']).default('active'),
      debt: z.enum(['1']).optional(),
      subject: z.string().max(200).optional(),
    }), req.query);
    const t = req.teacher;
    const at = nowIn(t.timezone, now());
    const w = where(t.id);
    w.params.push(at.date, at.min);
    if (b.show !== 'all') w.add('s.archived = ?', b.show === 'archived');
    if (b.q?.trim()) w.add('(s.name ilike ? or s.phone ilike ? or s.email ilike ? or s.subject ilike ?)', like(b.q));
    if (b.subject) w.add('s.subject = ?', b.subject);
    if (b.debt) w.raw('b.debt > 0');
    return read.students(db, w.params, `${w.sql} order by s.archived, s.name`);
  });

  http.post('/api/students', async (req) => {
    const s = req.teacher.settings;
    const b = parse(z.object({
      name: fields.name, phone: fields.phone.default(''), email: fields.email.default(''), subject: fields.subject.default(''),
      price: fields.price.default(s.default_price), duration: fields.duration.default(s.default_duration), notes: fields.notes.default(''),
    }), req.body);
    const rows = await db.query(
      `insert into students (teacher_id, name, phone, email, subject, price, duration, notes) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
      [req.teacher.id, b.name, b.phone, b.email, b.subject, b.price, b.duration, b.notes]);
    return { id: rows[0].id };
  });

  http.get('/api/students/:id', async (req): Promise<StudentDetail> => {
    const id = idParam(req.params);
    const t = req.teacher;
    const at = nowIn(t.timezone, now());
    const student = (await read.students(db, [t.id, at.date, at.min, id], 'and s.id = $4'))[0];
    if (!student) throw notFound('התלמיד');
    const [lessons, payments, homework, progress] = await Promise.all([
      read.lessons(db, [t.id, id], 'and l.student_id = $2 order by l.date desc, l.start_min desc'),
      read.payments(db, [t.id, id], 'and p.student_id = $2 order by p.paid_on desc, p.created_at desc'),
      read.homework(db, [t.id, at.date, id], 'and h.student_id = $3 order by h.given_on desc, h.created_at desc'),
      db.query('select id, student_id, date, text from student_notes where teacher_id = $1 and student_id = $2 order by date desc, created_at desc', [t.id, id]),
    ]);
    return { ...student, lessons, payments, homework, progress };
  });

  http.patch('/api/students/:id', async (req) => {
    const id = idParam(req.params);
    const b = parse(z.object({ ...fields, archived: z.boolean(), apply_price: z.boolean() }).partial(), req.body);
    const t = req.teacher;
    await db.tx(async (q) => {
      const old = (await q.query('select * from students where teacher_id = $1 and id = $2 for update', [t.id, id]))[0];
      if (!old) throw notFound('התלמיד');
      const n = { ...old, ...b };
      await q.query(
        'update students set name=$3, phone=$4, email=$5, subject=$6, price=$7, duration=$8, notes=$9, archived=$10 where teacher_id=$1 and id=$2',
        [t.id, id, n.name, n.phone, n.email, n.subject, n.price, n.duration, n.notes, n.archived]);
      // A new price only touches lessons that have not taken place yet, and only on request.
      if (b.apply_price && b.price !== undefined) {
        await q.query(`update lessons set price = $3 where teacher_id = $1 and student_id = $2 and status = 'scheduled'`, [t.id, id, b.price]);
      }
    });
    app.poke();
    return { ok: true };
  });

  http.delete('/api/students/:id', async (req) => {
    const rows = await db.query('delete from students where teacher_id = $1 and id = $2 returning id', [req.teacher.id, idParam(req.params)]);
    if (!rows.length) throw notFound('התלמיד');
    app.poke();
    return { ok: true };
  });

  http.post('/api/students/:id/progress', async (req) => {
    const id = idParam(req.params);
    const b = parse(z.object({ text: f.long.refine((v) => v !== '', 'חסר תוכן'), date: f.date.optional() }), req.body);
    const rows = await db.query(
      `insert into student_notes (teacher_id, student_id, date, text) select $1, s.id, $3, $4 from students s where s.teacher_id = $1 and s.id = $2 returning id`,
      [req.teacher.id, id, b.date ?? today(app, req.teacher), b.text]);
    if (!rows.length) throw notFound('התלמיד');
    return { id: rows[0].id };
  });

  http.patch('/api/progress/:id', async (req) => {
    const b = parse(z.object({ text: f.long.refine((v) => v !== '', 'חסר תוכן') }), req.body);
    const rows = await db.query('update student_notes set text = $3 where teacher_id = $1 and id = $2 returning id', [req.teacher.id, idParam(req.params), b.text]);
    if (!rows.length) throw notFound('הרישום');
    return { ok: true };
  });

  http.delete('/api/progress/:id', async (req) => {
    const rows = await db.query('delete from student_notes where teacher_id = $1 and id = $2 returning id', [req.teacher.id, idParam(req.params)]);
    if (!rows.length) throw notFound('הרישום');
    return { ok: true };
  });
}
