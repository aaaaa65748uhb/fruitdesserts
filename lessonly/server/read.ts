import type { Q } from './db.ts';
import type { DebtRow, Homework, Lesson, Payment, PayStatus, Student } from '../shared/types.ts';

/** The SELECTs every screen shares. $1 is the teacher, $2 today's date where noted. */

const payStatus = (charge: number, paid: number): PayStatus =>
  charge === 0 ? 'none' : paid >= charge ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

const LESSON = `
  select l.id, l.student_id, s.name as student_name, s.phone as student_phone, s.subject,
    l.date, l.start_min, l.duration, l.price, l.status, l.billable, l.status_reason,
    l.learned, l.topics, l.improve, l.notes, l.documented_at, l.series_id, g.charge, g.paid,
    (select count(*) from homework h where h.lesson_id = l.id)::int as homework_count
  from lessons l
  join students s on s.id = l.student_id
  join lesson_ledger($1) g on g.lesson_id = l.id
  where l.teacher_id = $1`;

export async function lessons(q: Q, params: unknown[], tail: string): Promise<Lesson[]> {
  const rows = await q.query(`${LESSON} ${tail}`, params);
  return rows.map((r) => ({ ...r, pay_status: payStatus(r.charge, r.paid) }));
}

/** Needs $2 = today and $3 = minutes since midnight. */
export const students = (q: Q, params: unknown[], tail: string): Promise<Student[]> => q.query(`
  select s.id, s.name, s.phone, s.email, s.subject, s.price, s.duration, s.notes, s.archived, s.created_at,
    b.debt, b.credit, n.date as next_date, n.start_min as next_min,
    (select max(l.date) from lessons l where l.student_id = s.id and l.status = 'completed') as last_date,
    (select count(*) from lessons l where l.student_id = s.id and l.status = 'completed')::int as lessons_done,
    (select count(*) from homework h where h.student_id = s.id and h.status <> 'reviewed')::int as homework_open,
    (select p.method from payments p where p.student_id = s.id order by p.paid_on desc, p.created_at desc limit 1) as last_method
  from students s
  join student_balances($1) b on b.student_id = s.id
  left join lateral (
    select l.date, l.start_min from lessons l
    where l.student_id = s.id and l.status = 'scheduled' and (l.date, l.start_min) >= ($2::date, $3::int)
    order by l.date, l.start_min limit 1
  ) n on true
  where s.teacher_id = $1 ${tail}`, params);

export const payments = (q: Q, params: unknown[], tail: string): Promise<Payment[]> => q.query(`
  select p.id, p.student_id, s.name as student_name, p.lesson_id, l.date as lesson_date, l.start_min as lesson_min,
    p.amount, p.method, p.paid_on, p.note, p.created_at
  from payments p join students s on s.id = p.student_id left join lessons l on l.id = p.lesson_id
  where p.teacher_id = $1 ${tail}`, params);

/** Needs $2 = today. */
export const homework = (q: Q, params: unknown[], tail: string): Promise<Homework[]> => q.query(`
  select h.id, h.student_id, s.name as student_name, s.phone as student_phone, h.lesson_id, l.date as lesson_date,
    h.details, h.given_on, h.due_on, h.status, h.submitted_on, h.reviewed_on, h.grade, h.feedback,
    (h.status = 'pending' and h.due_on is not null and h.due_on < $2::date) as overdue
  from homework h join students s on s.id = h.student_id left join lessons l on l.id = h.lesson_id
  where h.teacher_id = $1 ${tail}`, params);

export const debts = (q: Q, teacherId: string): Promise<DebtRow[]> => q.query(`
  select s.id as student_id, s.name as student_name, s.phone as student_phone, b.debt, b.open_lessons as lessons, b.since
  from student_balances($1) b join students s on s.id = b.student_id
  where b.debt > 0 order by b.debt desc, s.name`, [teacherId]);
