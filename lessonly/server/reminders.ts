import { z } from 'zod';
import type { Q } from './db.ts';
import { type App, f, parse, type Teacher } from './http.ts';
import * as read from './read.ts';
import { addDays, fmtMin, nowIn, zonedToEpoch } from '../shared/time.ts';
import { count, money } from '../shared/text.ts';
import type { Notification } from '../shared/types.ts';

interface Draft { kind: Notification['kind']; key: string; title: string; body: string; student_id: string | null; ref_id: string | null }

/** Works out what this teacher should be reminded of right now. The unique key
 *  makes each reminder happen once, however often this runs. */
export async function collect(db: Q, t: Teacher, now: Date): Promise<Notification[]> {
  const s = t.settings;
  const { date: day, min } = nowIn(t.timezone, now);
  const drafts: Draft[] = [];

  if (s.lesson_reminder_min) {
    const soon = await read.lessons(db, [t.id, day, addDays(day, 1)], `and l.status = 'scheduled' and l.date between $2 and $3 order by l.date, l.start_min`);
    for (const l of soon) {
      const left = Math.round((zonedToEpoch(l.date, l.start_min, t.timezone) - now.getTime()) / 60_000);
      if (left < 0 || left > s.lesson_reminder_min) continue;
      drafts.push({
        kind: 'lesson', key: `lesson:${l.id}:${l.date}:${l.start_min}`, student_id: l.student_id, ref_id: l.id,
        title: left < 1 ? `השיעור עם ${l.student_name} מתחיל עכשיו` : `שיעור עם ${l.student_name} בעוד ${count(left, 'דקה', 'דקות')}`,
        body: `${fmtMin(l.start_min)}–${fmtMin(l.start_min + l.duration)}${l.subject ? ` · ${l.subject}` : ''}`,
      });
    }
  }

  if (min >= s.daily_reminder_min) {
    if (s.payment_reminder_days !== null) {
      const cutoff = addDays(day, -s.payment_reminder_days);
      const recent = new Set((await db.query(`select student_id from notifications where teacher_id = $1 and kind = 'payment' and created_at > $2::timestamptz - interval '6 days 12 hours'`, [t.id, now.toISOString()])).map((r) => r.student_id));
      for (const d of await read.debts(db, t.id)) {
        // At most once a week per student.
        if (d.since > cutoff || recent.has(d.student_id)) continue;
        drafts.push({
          kind: 'payment', key: `payment:${d.student_id}:${day}`, student_id: d.student_id, ref_id: null,
          title: `תשלום פתוח: ${d.student_name}`, body: `${money(d.debt)} עבור ${count(d.lessons, 'שיעור אחד', 'שיעורים')}`,
        });
      }
    }
    if (s.homework_reminder) {
      const late = await read.homework(db, [t.id, day, addDays(day, -14)], `and h.status = 'pending' and h.due_on < $2::date and h.due_on >= $3::date`);
      for (const h of late) {
        drafts.push({
          kind: 'homework', key: `homework:${h.id}:${h.due_on}`, student_id: h.student_id, ref_id: h.id,
          title: `שיעורי בית שלא הוגשו: ${h.student_name}`, body: h.details.slice(0, 120),
        });
      }
    }
  }

  const fresh: Notification[] = [];
  for (const d of drafts) {
    fresh.push(...await db.query(`
      insert into notifications (teacher_id, kind, key, title, body, student_id, ref_id, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)
      on conflict (teacher_id, key) do nothing returning id, kind, title, body, student_id, ref_id, created_at, read_at`,
      [t.id, d.kind, d.key, d.title, d.body, d.student_id, d.ref_id, now.toISOString()]));
  }
  return fresh;
}

export function reminderRoutes(app: App) {
  const { http, db } = app;

  http.get('/api/notifications', async (req): Promise<Notification[]> => {
    // Also collected here, so the bell is right even if the server was asleep.
    const fresh = await collect(db, req.teacher, app.now());
    if (fresh.length) app.deliver(req.teacher.id, fresh);
    await db.query(`delete from notifications where teacher_id = $1 and created_at < $2::timestamptz - interval '60 days'`, [req.teacher.id, app.now().toISOString()]);
    return db.query(`select id, kind, title, body, student_id, ref_id, created_at, read_at from notifications where teacher_id = $1 order by created_at desc limit 60`, [req.teacher.id]);
  });

  http.post('/api/notifications/read', async (req) => {
    const b = parse(z.object({ id: f.id.optional() }), req.body);
    await db.query('update notifications set read_at = $3 where teacher_id = $1 and read_at is null and ($2::uuid is null or id = $2)', [req.teacher.id, b.id ?? null, app.now().toISOString()]);
    return { ok: true };
  });
}
