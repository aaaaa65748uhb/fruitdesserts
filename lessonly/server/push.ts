import * as webpush from 'web-push';
import { z } from 'zod';
import type { Q } from './db.ts';
import { type App, HttpError, parse, type Teacher, withDefaults } from './http.ts';
import { collect } from './reminders.ts';
import { addDays, nowIn, zonedToEpoch } from '../shared/time.ts';
import type { Notification } from '../shared/types.ts';

/** Push services want an address of whoever runs the server. */
const CONTACT = [process.env.PUBLIC_URL, process.env.RENDER_EXTERNAL_URL].find((u) => u?.startsWith('https://')) ?? 'https://example.com';

async function push(app: App, teacherId: string, message: { title: string; body: string; url: string; tag: string }) {
  const subs = await app.db.query('select endpoint, p256dh, auth from push_subscriptions where teacher_id = $1', [teacherId]);
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), {
        TTL: 3600, urgency: 'high', timeout: 15_000,
        vapidDetails: { subject: CONTACT, publicKey: app.vapid.publicKey, privateKey: app.vapid.privateKey },
      });
      sent++;
    } catch (e: any) {
      // The browser dropped this subscription; stop sending to it.
      if (e.statusCode === 404 || e.statusCode === 410) await app.db.query('delete from push_subscriptions where endpoint = $1', [s.endpoint]);
      else app.http.log.warn(`push failed: ${e.statusCode ?? e.message}`);
    }
  }));
  return { sent, total: subs.length };
}

const URLS = { lesson: '/?lesson=', payment: '/students/', homework: '/homework' };
const urlOf = (n: Notification) => (n.kind === 'lesson' ? URLS.lesson + n.ref_id : n.kind === 'payment' ? URLS.payment + n.student_id : URLS.homework);

export async function deliver(app: App, teacherId: string, fresh: Notification[]) {
  const lessons = fresh.filter((n) => n.kind === 'lesson');
  for (const n of lessons) await push(app, teacherId, { title: n.title, body: n.body, url: urlOf(n), tag: n.id });
  // Several payment or homework reminders become one message, not a burst.
  for (const kind of ['payment', 'homework'] as const) {
    const list = fresh.filter((n) => n.kind === kind);
    if (list.length === 1) await push(app, teacherId, { title: list[0]!.title, body: list[0]!.body, url: urlOf(list[0]!), tag: kind });
    else if (list.length > 1) {
      await push(app, teacherId, {
        title: kind === 'payment' ? `${list.length} תלמידים עם תשלום פתוח` : `${list.length} משימות שלא הוגשו בזמן`,
        body: list.map((n) => n.title.split(': ')[1]).slice(0, 6).join(', '), url: kind === 'payment' ? '/payments' : '/homework', tag: kind,
      });
    }
  }
}

async function runAll(app: App) {
  for (const row of await app.db.query('select id, name, email, timezone, settings from teachers')) {
    const t: Teacher = { ...row, settings: withDefaults(row.settings) };
    await deliver(app, t.id, await collect(app.db, t, app.now()));
  }
}

/** When there is next something to do. Between those moments the database is
 *  left alone, which matters on hosts that bill or sleep by database activity. */
async function nextWake(app: App, now: number): Promise<number> {
  let next = now + 6 * 3600_000;
  for (const t of await app.db.query('select id, timezone, settings from teachers')) {
    const s = withDefaults(t.settings);
    const at = nowIn(t.timezone, new Date(now));
    if (s.payment_reminder_days !== null || s.homework_reminder) {
      const day = at.min < s.daily_reminder_min ? at.date : addDays(at.date, 1);
      next = Math.min(next, zonedToEpoch(day, s.daily_reminder_min, t.timezone));
    }
    if (s.lesson_reminder_min) {
      const rows = await app.db.query(`select date, start_min from lessons where teacher_id = $1 and status = 'scheduled' and date between $2 and $3 order by date, start_min`, [t.id, at.date, addDays(at.date, 2)]);
      for (const l of rows) {
        const due = zonedToEpoch(l.date, l.start_min, t.timezone) - s.lesson_reminder_min * 60_000;
        if (due > now) { next = Math.min(next, due); break; }
      }
    }
  }
  return next;
}

export function startScheduler(app: App) {
  let wakeAt = 0;
  let busy = false;
  const tick = async () => {
    if (busy || app.now().getTime() < wakeAt) return;
    busy = true;
    wakeAt = Infinity;
    const started = app.now().getTime();
    try {
      await runAll(app);
      wakeAt = Math.min(wakeAt, await nextWake(app, started));
    } catch (e) {
      wakeAt = app.now().getTime() + 60_000;
      app.http.log.error(e, 'reminders failed; retrying in a minute');
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(tick, 15_000);
  timer.unref();
  // A change that lands during a run sets wakeAt to 0, and Math.min above keeps it.
  app.poke = () => { wakeAt = 0; };
  void tick();
  return () => clearInterval(timer);
}

export async function loadVapid(db: Q) {
  const keys = webpush.generateVAPIDKeys();
  await db.query(`insert into app_config (key, value) values ('vapid', $1) on conflict (key) do nothing`, [JSON.stringify(keys)]);
  return JSON.parse((await db.query(`select value from app_config where key = 'vapid'`))[0].value) as typeof keys;
}

export function pushRoutes(app: App) {
  const { http, db } = app;

  http.post('/api/push', async (req) => {
    const b = parse(z.object({ endpoint: z.url().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }), req.body);
    // Only real browser push services: the server must not be steered into calling arbitrary addresses.
    if (!app.pushHosts.test(b.endpoint)) throw new HttpError(400, 'הדפדפן הזה לא נתמך להתראות.', 'push_host');
    await db.query(`
      insert into push_subscriptions (endpoint, teacher_id, p256dh, auth) values ($1,$2,$3,$4)
      on conflict (endpoint) do update set teacher_id = excluded.teacher_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      [b.endpoint, req.teacher.id, b.keys.p256dh, b.keys.auth]);
    return { ok: true };
  });

  http.post('/api/push/remove', async (req) => {
    const b = parse(z.object({ endpoint: z.string().max(1000) }), req.body);
    await db.query('delete from push_subscriptions where teacher_id = $1 and endpoint = $2', [req.teacher.id, b.endpoint]);
    return { ok: true };
  });

  http.post('/api/push/test', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req) =>
    push(app, req.teacher.id, { title: 'ההתראות פועלות', body: 'כך ייראו התזכורות של Lessonly.', url: '/', tag: 'test' }));
}
