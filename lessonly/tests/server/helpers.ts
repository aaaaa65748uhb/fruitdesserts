import type { InjectOptions } from 'fastify';
import { buildApp, type Options } from '../../server/app.ts';
import { openDb } from '../../server/db.ts';

/** TEST_DATABASE_URL runs the same tests against a Postgres server; each app gets its own schema. */
export async function startApp(opts: Partial<Options> = {}) {
  const base = process.env.TEST_DATABASE_URL;
  let url: string | undefined;
  if (base) {
    const schema = `t_${process.pid}_${Math.random().toString(36).slice(2)}`;
    const { default: pg } = await import('pg');
    const c = new pg.Client({ connectionString: base });
    await c.connect();
    await c.query(`create schema ${schema}`);
    await c.end();
    url = `${base}${base.includes('?') ? '&' : '?'}options=-c%20search_path%3D${schema}`;
  }
  const db = await openDb({ url });
  const clock = { at: new Date('2026-03-10T10:00:00Z') }; // Tuesday, 12:00 in Israel
  const app = await buildApp({ db, now: () => clock.at, rateLimit: 100_000, ...opts });
  return { app, db, clock, close: async () => { await app.http.close(); await db.close(); } };
}
export type Running = Awaited<ReturnType<typeof startApp>>;

export class Client {
  cookie = '';
  private r: Running;
  constructor(r: Running) { this.r = r; }
  async raw(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await this.r.app.http.inject({
      method: method as InjectOptions['method'], url,
      headers: { 'x-lessonly': '1', cookie: this.cookie, ...headers },
      ...(body === undefined ? {} : { payload: body as object }),
    });
    const set = res.cookies.find((c) => c.name === 'lessonly_sid');
    if (set) this.cookie = `lessonly_sid=${set.value}`;
    return res;
  }
  /** Sends a request, checks the status and returns the parsed body. */
  async call(method: string, url: string, body?: unknown, status = 200): Promise<any> {
    const res = await this.raw(method, url, body);
    if (res.statusCode !== status) throw new Error(`${method} ${url}: expected ${status}, got ${res.statusCode}: ${res.body.slice(0, 300)}`);
    return res.json();
  }
  get = (url: string, status?: number) => this.call('GET', url, undefined, status);
  post = (url: string, body: unknown = {}, status?: number) => this.call('POST', url, body, status);
  patch = (url: string, body: unknown, status?: number) => this.call('PATCH', url, body, status);
  del = (url: string, status?: number) => this.call('DELETE', url, undefined, status);

  static n = 0;
  static async signedUp(r: Running, name = 'מורה') {
    const c = new Client(r);
    const email = `t${++Client.n}@example.com`;
    const out = await c.post('/api/auth/register', { name, email, password: 'correct horse' });
    return Object.assign(c, { email, code: out.recovery_code as string });
  }
  async student(name = 'נועה לוי', extra: object = {}) {
    return (await this.post('/api/students', { name, phone: '050-1234567', subject: 'מתמטיקה', price: 15000, ...extra })).id as string;
  }
  async lesson(student_id: string, date: string, start_min = 960, extra: object = {}) {
    return (await this.post('/api/lessons', { student_id, date, start_min, duration: 60, price: 15000, ...extra })).id as string;
  }
}
