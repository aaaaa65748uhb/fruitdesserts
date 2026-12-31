import { z } from 'zod';
import { type App, like, parse } from '../http.ts';
import * as read from '../read.ts';
import { ensureDailySnapshot } from '../backup.ts';
import { addDays, addMonths, endOfMonth, nowIn, startOfMonth, startOfWeek } from '../../shared/time.ts';
import type { Q } from '../db.ts';
import type { Dashboard, Report, SearchResult } from '../../shared/types.ts';

export async function buildReport(q: Q, teacherId: string, year: number, month: number | null): Promise<Report> {
  const yearFrom = `${year}-01-01`, yearTo = `${year}-12-31`;
  const from = month ? `${year}-${String(month).padStart(2, '0')}-01` : yearFrom;
  const to = month ? endOfMonth(from) : yearTo;
  const prevFrom = month ? addMonths(from, -1) : `${year - 1}-01-01`;
  const prevTo = month ? endOfMonth(prevFrom) : `${year - 1}-12-31`;
  const range = [teacherId, from, to];

  const [months, totals, received, prev, methods, students, debts, years, active] = await Promise.all([
    q.query(`
      select m as month,
        coalesce((select sum(p.amount) from payments p where p.teacher_id = $1 and p.paid_on between $2 and $3 and extract(month from p.paid_on) = m), 0)::int as received,
        coalesce(sum(l.price) filter (where l.billable), 0)::int as value,
        count(l.id) filter (where l.status = 'completed')::int as completed,
        count(l.id) filter (where l.status in ('no_show','cancelled'))::int as missed,
        count(distinct l.student_id) filter (where l.status = 'completed')::int as students
      from generate_series(1, 12) m
      left join lessons l on l.teacher_id = $1 and l.date between $2 and $3 and extract(month from l.date) = m
      group by m order by m`, [teacherId, yearFrom, yearTo]),
    q.query(`
      select coalesce(sum(price) filter (where billable), 0)::int as value,
        count(*) filter (where status = 'completed')::int as completed,
        count(*) filter (where status in ('no_show','cancelled'))::int as missed,
        count(distinct student_id) filter (where status = 'completed')::int as students,
        coalesce(sum(duration) filter (where status = 'completed'), 0)::int as hours_min
      from lessons where teacher_id = $1 and date between $2 and $3`, range),
    q.query('select coalesce(sum(amount), 0)::int as v from payments where teacher_id = $1 and paid_on between $2 and $3', range),
    q.query('select coalesce(sum(amount), 0)::int as v from payments where teacher_id = $1 and paid_on between $2 and $3', [teacherId, prevFrom, prevTo]),
    q.query('select method, sum(amount)::int as amount, count(*)::int as count from payments where teacher_id = $1 and paid_on between $2 and $3 group by method order by 2 desc', range),
    q.query(`
      select s.id as student_id, s.name as student_name, coalesce(l.n, 0)::int as lessons, coalesce(l.value, 0)::int as value, coalesce(p.amount, 0)::int as received
      from students s
      left join (select student_id, count(*) filter (where status = 'completed') as n, sum(price) filter (where billable) as value
        from lessons where teacher_id = $1 and date between $2 and $3 group by 1) l on l.student_id = s.id
      left join (select student_id, sum(amount) as amount from payments where teacher_id = $1 and paid_on between $2 and $3 group by 1) p on p.student_id = s.id
      where s.teacher_id = $1 and (coalesce(l.n, 0) > 0 or coalesce(l.value, 0) > 0 or p.amount > 0) order by received desc, value desc, s.name`, range),
    read.debts(q, teacherId),
    q.query(`
      select distinct y::int as y from (
        select extract(year from date) as y from lessons where teacher_id = $1 union select extract(year from paid_on) from payments where teacher_id = $1
      ) a order by 1 desc`, [teacherId]),
    q.query('select count(*)::int as n from students where teacher_id = $1 and not archived', [teacherId]),
  ]);

  return {
    year, month, months: months as any, methods: methods as any, students: students as any, debts,
    years: years.map((r) => r.y),
    totals: { ...totals[0], received: received[0].v, prev_received: prev[0].v },
    debt_total: debts.reduce((a, d) => a + d.debt, 0),
    students_active: active[0].n,
  };
}

export function overviewRoutes(app: App) {
  const { http, db } = app;

  http.get('/api/dashboard', async (req): Promise<Dashboard> => {
    const t = req.teacher;
    const { date: day, min } = nowIn(t.timezone, app.now());
    const month = startOfMonth(day);
    await ensureDailySnapshot(app, t).catch((e) => req.log.error(e));
    const [today, next, toDocument, students, income, prev, debts, review, overdue, week] = await Promise.all([
      read.lessons(db, [t.id, day], 'and l.date = $2 order by l.start_min'),
      read.lessons(db, [t.id, day, min], `and l.status = 'scheduled' and (l.date > $2 or (l.date = $2 and l.start_min + l.duration > $3)) order by l.date, l.start_min limit 1`),
      read.lessons(db, [t.id, day, min, addDays(day, -30)], `and l.status = 'scheduled' and l.date >= $4 and (l.date < $2 or (l.date = $2 and l.start_min + l.duration <= $3)) order by l.date desc, l.start_min desc limit 50`),
      db.query('select count(*)::int as total, count(*) filter (where not archived)::int as active from students where teacher_id = $1', [t.id]),
      db.query('select coalesce(sum(amount), 0)::int as v, count(*)::int as n from payments where teacher_id = $1 and paid_on between $2 and $3', [t.id, month, endOfMonth(day)]),
      db.query('select coalesce(sum(amount), 0)::int as v from payments where teacher_id = $1 and paid_on >= $2 and paid_on < $3', [t.id, addMonths(month, -1), month]),
      read.debts(db, t.id),
      read.homework(db, [t.id, day], `and h.status = 'submitted' order by h.submitted_on, h.created_at`),
      db.query(`select count(*)::int as n from homework where teacher_id = $1 and status = 'pending' and due_on < $2`, [t.id, day]),
      db.query(`select count(*)::int as n from lessons where teacher_id = $1 and status in ('scheduled','completed') and date between $2 and $3`, [t.id, startOfWeek(day), addDays(startOfWeek(day), 6)]),
    ]);
    return {
      today: day, now_min: min, lessons_today: today, next_lesson: next[0] ?? null, to_document: toDocument,
      students_active: students[0].active, students_total: students[0].total,
      income_month: income[0].v, payments_month: income[0].n, income_prev_month: prev[0].v,
      debt_total: debts.reduce((a, d) => a + d.debt, 0), debts,
      homework_review: review, homework_overdue: overdue[0].n, lessons_week: week[0].n,
    };
  });

  http.get('/api/reports', async (req) => {
    const b = parse(z.object({ year: z.coerce.number().int().min(1990).max(2100), month: z.coerce.number().int().min(1).max(12).optional() }), req.query);
    return buildReport(db, req.teacher.id, b.year, b.month ?? null);
  });

  http.get('/api/search', async (req): Promise<SearchResult> => {
    const { q } = parse(z.object({ q: z.string().trim().min(1).max(200) }), req.query);
    const t = req.teacher;
    const at = nowIn(t.timezone, app.now());
    const p = like(q);
    const [students, lessons, payments, homework] = await Promise.all([
      read.students(db, [t.id, at.date, at.min, p], 'and (s.name ilike $4 or s.phone ilike $4 or s.email ilike $4 or s.subject ilike $4 or s.notes ilike $4) order by s.archived, s.name limit 8'),
      read.lessons(db, [t.id, p, at.date], 'and (s.name ilike $2 or l.learned ilike $2 or l.topics ilike $2 or l.improve ilike $2 or l.notes ilike $2) order by abs(l.date - $3::date), l.start_min limit 8'),
      read.payments(db, [t.id, p], 'and (s.name ilike $2 or p.note ilike $2) order by p.paid_on desc, p.created_at desc limit 8'),
      read.homework(db, [t.id, at.date, p], 'and (s.name ilike $3 or h.details ilike $3 or h.feedback ilike $3) order by h.given_on desc limit 8'),
    ]);
    return { students, lessons, payments, homework };
  });
}
