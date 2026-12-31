// The whole "server" of the phone edition. The routes are the very same ones the
// server edition uses; here they are called directly, on a database that lives in
// memory, and after every change the tables that changed are saved on the device.
import { z } from 'zod';
import type { DB, Q } from '../../../server/db.ts';
import { type App, f, HttpError, parse, type Teacher, withDefaults } from '../../../server/http.ts';
import { MIGRATIONS } from '../../../server/migrations.ts';
import { backupRoutes } from '../../../server/backup.ts';
import { reminderRoutes } from '../../../server/reminders.ts';
import { lessonRoutes } from '../../../server/routes/lessons.ts';
import { meRoutes } from '../../../server/routes/me.ts';
import { homeworkRoutes, paymentRoutes } from '../../../server/routes/money.ts';
import { overviewRoutes } from '../../../server/routes/overview.ts';
import { studentRoutes } from '../../../server/routes/students.ts';
import { startEngine } from './engine.ts';
import { readAll, write } from './store.ts';

/** In an order in which each table only points at earlier ones. */
const TABLES = ['teachers', 'students', 'lessons', 'payments', 'homework', 'student_notes', 'notifications', 'snapshots'];
const META = 'meta';

export interface Answer { status: number; data: any; headers: Record<string, string> }
type Handler = (req: any, reply: any) => unknown;

class Router {
  routes: { method: string; parts: string[]; run: Handler }[] = [];
  private add = (method: string) => (path: string, a: object | Handler, b?: Handler) => { this.routes.push({ method, parts: path.split('/'), run: b ?? (a as Handler) }); };
  get = this.add('GET');
  post = this.add('POST');
  patch = this.add('PATCH');
  delete = this.add('DELETE');
  log = console;
  find(method: string, path: string) {
    const parts = path.split('/');
    for (const r of this.routes) {
      if (r.method !== method || r.parts.length !== parts.length) continue;
      const params: Record<string, string> = {};
      if (r.parts.every((p, i) => (p[0] === ':' ? ((params[p.slice(1)] = decodeURIComponent(parts[i]!)), true) : p === parts[i]))) return { run: r.run, params };
    }
    return null;
  }
}

/** Only one window may hold the data: two would overwrite each other. */
async function claim() {
  if (!navigator.locks) return;
  await new Promise<void>((ok, bad) => {
    navigator.locks.request('lessonly', { signal: AbortSignal.timeout(2500) }, () => { ok(); return new Promise(() => {}); })
      .catch(() => bad(new HttpError(423, 'Lessonly כבר פתוחה בחלון אחר. אפשר לסגור אותו ולנסות שוב.', 'open_elsewhere')));
  });
}
let claimed: Promise<void> | null = null;

async function start() {
  await (claimed ??= claim().catch((e) => { claimed = null; throw e; }));
  const [pg, saved] = await Promise.all([startEngine(), readAll()]);
  const schema: number = saved.has(META) ? JSON.parse(saved.get(META)!).schema : 0;
  if (schema > MIGRATIONS.length) throw new HttpError(409, 'הנתונים נשמרו בגרסה חדשה יותר של Lessonly. צריך לסגור את האפליקציה ולפתוח אותה שוב.', 'old_version');

  const rows = async (sql: string, params?: unknown[]) => (await pg.query(sql, params as any[])).rows as any[];
  const fill = async (q: (sql: string, params?: unknown[]) => Promise<unknown>) => {
    for (const t of TABLES) if (saved.has(t)) await q(`insert into ${t} select * from json_populate_recordset(null::${t}, $1::json)`, [saved.get(t)]);
  };
  // The data goes into tables of the version it was saved in, and moves on from there.
  for (const m of MIGRATIONS.slice(0, schema)) await pg.exec(m);
  await fill(rows);
  for (const m of MIGRATIONS.slice(schema)) await pg.exec(m);

  let changed = schema > 0 && schema < MIGRATIONS.length, copies = changed;
  const watch = (sql: string) => {
    if (!/\b(insert\s+into|update|delete\s+from)\s/i.test(sql)) return;
    changed = true;
    // The daily copies are large and rarely change, so they are read out only then.
    if (/\b(insert\s+into|update|delete\s+from)\s+(snapshots|teachers)\b/i.test(sql)) copies = true;
  };
  const db: DB = {
    kind: 'embedded',
    query: (sql, params) => { watch(sql); return rows(sql, params) as any; },
    exec: async (sql) => { await pg.exec(sql); },
    tx: (fn) => pg.transaction((t) => fn({ query: async (sql, params) => { watch(sql); return (await t.query(sql, params as any[])).rows as any; } } as Q)) as any,
    close: () => pg.close(),
  };

  async function save() {
    if (!changed) return;
    const next = new Map<string, string>();
    for (const t of TABLES) {
      if (t === 'snapshots' && !copies) continue;
      const text = (await rows(`select coalesce(json_agg(t)::text, '[]') as text from ${t} t`))[0].text as string;
      if (text !== saved.get(t)) next.set(t, text);
    }
    next.set(META, JSON.stringify({ schema: MIGRATIONS.length, saved_at: new Date().toISOString() }));
    await write(next);
    for (const [k, v] of next) saved.set(k, v);
    changed = copies = false;
  }
  /** Back to what is saved, so the screen never shows something that is not. */
  async function undo() {
    await pg.transaction(async (t) => {
      await t.query(`truncate ${TABLES.join(', ')} cascade`);
      await fill((sql, params) => t.query(sql, params as any[]));
    });
    changed = copies = false;
  }

  const http = new Router();
  const app: App = { http: http as any, db, now: () => new Date(), poke: () => {}, deliver: () => {}, vapid: { publicKey: '', privateKey: '' }, pushHosts: /^$/ };
  meRoutes(app);
  studentRoutes(app);
  lessonRoutes(app);
  paymentRoutes(app);
  homeworkRoutes(app);
  overviewRoutes(app);
  backupRoutes(app);
  reminderRoutes(app);

  const owner = async (): Promise<Teacher | null> => {
    const t = (await rows('select id, name, email, timezone, settings from teachers limit 1'))[0];
    return t ? { ...t, settings: withDefaults(t.settings) } : null;
  };
  http.post('/api/start', async (req) => {
    const b = parse(z.object({ name: f.name, timezone: f.timezone.optional() }), req.body);
    await db.query(`insert into teachers (name, email, password_hash, recovery_hash, timezone) values ($1, '', '', '', $2)`, [b.name, b.timezone ?? 'Asia/Jerusalem']);
    return { ok: true };
  });
  http.post('/api/erase', async () => { await db.query('delete from teachers'); return { ok: true }; });

  async function answer(method: string, url: string, body: unknown): Promise<Answer> {
    const { pathname, searchParams } = new URL(url, 'http://phone');
    const headers: Record<string, string> = {};
    try {
      const teacher = await owner();
      if (!teacher && pathname === '/api/me') return { status: 200, data: null, headers };
      if (!teacher && pathname !== '/api/start') throw new HttpError(401, 'היומן עוד לא נפתח.', 'signed_out');
      const route = http.find(method, pathname);
      if (!route) throw new HttpError(404, 'הכתובת לא קיימת.', 'not_found');
      const reply = { header(k: string, v: string) { headers[k] = v; return reply; }, type: (v: string) => reply.header('content-type', v) };
      const out = await route.run({ params: route.params, query: Object.fromEntries(searchParams), body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)), teacher, log: console }, reply);
      if (method !== 'GET') await store(); else await save().catch((e) => console.warn('will be saved with the next change', e));
      // Files stay as they are; everything else travels as text would.
      return { status: 200, data: headers['content-disposition'] ? out : JSON.parse(JSON.stringify(out ?? null)), headers };
    } catch (e: any) {
      if (method !== 'GET' && changed) await undo();
      if (e instanceof HttpError) return { status: e.status, data: { error: e.code, message: e.message, ...e.extra }, headers };
      console.error(e);
      return { status: 500, data: { error: 'failed', message: 'משהו השתבש, והשינוי לא נשמר. מה שנשמר קודם לא נפגע; אפשר לנסות שוב.' }, headers };
    }
  }
  const store = () => save().catch((e) => {
    console.warn('saving failed', e);
    throw new HttpError(507, 'השמירה לא הצליחה, והשינוי לא נשמר. כדאי לבדוק שיש מקום פנוי במכשיר ולנסות שוב.', 'not_saved');
  });

  if (changed) await save();
  // One at a time: a save always holds exactly the change that asked for it.
  let last: Promise<unknown> = Promise.resolve();
  return (method: string, url: string, body?: unknown) => {
    const mine = last.then(() => answer(method, url, body));
    last = mine;
    return mine;
  };
}

let ready: ReturnType<typeof start> | null = null;

export async function handle(method: string, url: string, body?: unknown): Promise<Answer> {
  try {
    const run = await (ready ??= start().catch((e) => { ready = null; throw e; }));
    return await run(method, url, body);
  } catch (e: any) {
    if (e instanceof HttpError) return { status: e.status, data: { error: e.code, message: e.message }, headers: {} };
    // Whatever is in memory now is not to be trusted: the next request starts again from the saved copy.
    ready = null;
    console.warn('could not start', e);
    return { status: 0, headers: {}, data: { error: 'not_started', message: navigator.onLine
      ? 'היומן לא נפתח. הנתונים השמורים לא נפגעו. אפשר לנסות שוב; אם זה חוזר, כדאי לעדכן את תוכנת המכשיר (באייפון: iOS 16.4 ומעלה).'
      : 'בפתיחה הראשונה צריך חיבור לאינטרנט. אחר כך Lessonly עובדת גם בלי.' } };
  }
}
