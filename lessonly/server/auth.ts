import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { type App, f, HttpError, parse, settingsSchema, withDefaults } from './http.ts';
import type { Me } from '../shared/types.ts';

const COOKIE = 'lessonly_sid';
const SESSION_DAYS = 90;
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (secret: string, salt: Buffer) =>
  new Promise<Buffer>((ok, bad) => scrypt(secret.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? bad(e) : ok(k))));

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(secret, salt)).toString('base64')}`;
}

export async function checkSecret(secret: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split('.').map((p) => Buffer.from(p, 'base64'));
  return timingSafeEqual(await derive(secret, salt!), key!);
}

const sha = (token: string) => createHash('sha256').update(token).digest('hex');

/** 20 characters without look-alikes, about 98 bits: XXXXX-XXXXX-XXXXX-XXXXX */
function newRecoveryCode(): string {
  const abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let out = '';
  while (out.length < 20) for (const b of randomBytes(32)) if (b < 248 && out.length < 20) out += abc[b % 31];
  return out.match(/.{5}/g)!.join('-');
}
const cleanCode = (c: string) => c.toUpperCase().replace(/[^0-9A-Z]/g, '');

/** Slows down password guessing against one account, whatever address it comes from. */
class Throttle {
  private hits = new Map<string, { n: number; until: number }>();
  private max = 12;
  private windowMs = 15 * 60_000;
  check(key: string) {
    const h = this.hits.get(key);
    if (h && h.until > Date.now() && h.n >= this.max) {
      throw new HttpError(429, 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה.', 'throttled');
    }
  }
  fail(key: string) {
    if (this.hits.size > 10_000) this.hits.clear();
    const h = this.hits.get(key);
    if (h && h.until > Date.now()) h.n++;
    else this.hits.set(key, { n: 1, until: Date.now() + this.windowMs });
  }
  clear(key: string) { this.hits.delete(key); }
}

const email = f.email.refine((v) => v !== '', 'חסרה כתובת אימייל').transform((v) => v.toLowerCase());
const password = z.string().min(8, 'הסיסמה צריכה להכיל לפחות 8 תווים').max(200, 'הסיסמה ארוכה מדי');

export function authRoutes(app: App, opts: { signup: boolean }) {
  const { http, db } = app;
  const throttle = new Throttle();
  const decoy = hashSecret(randomBytes(16).toString('hex'));
  const strict = { config: { rateLimit: { max: 30, timeWindow: '5 minutes' } } };

  const cookie = (req: FastifyRequest) => ({
    path: '/', httpOnly: true, sameSite: 'lax' as const, secure: req.protocol === 'https', maxAge: SESSION_DAYS * 86400,
  });

  async function startSession(req: FastifyRequest, reply: FastifyReply, teacherId: string) {
    const token = randomBytes(32).toString('base64url');
    await db.query('delete from sessions where expires_at < now()');
    await db.query(`insert into sessions (token_hash, teacher_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), teacherId]);
    reply.setCookie(COOKIE, token, cookie(req));
  }

  const PUBLIC = new Set(['/api/health', '/api/auth/register', '/api/auth/login', '/api/auth/recover', '/api/auth/options']);

  http.addHook('preHandler', async (req, reply) => {
    const path = req.url.split('?')[0]!;
    if (!path.startsWith('/api/')) return;
    // A custom header cannot be sent from another site without a CORS approval
    // this server never gives, so it stops cross-site request forgery.
    if (req.method !== 'GET' && req.headers['x-lessonly'] !== '1') throw new HttpError(403, 'הבקשה נחסמה.', 'csrf');
    if (PUBLIC.has(path)) return;
    const token = req.cookies[COOKIE];
    const row = token && (await db.query(
      `select t.id, t.name, t.email, t.timezone, t.settings, s.token_hash, s.expires_at < now() + interval '${SESSION_DAYS - 7} days' as stale
       from sessions s join teachers t on t.id = s.teacher_id where s.token_hash = $1 and s.expires_at > now()`, [sha(token)]))[0];
    if (!row) throw new HttpError(401, 'צריך להתחבר מחדש.', 'signed_out');
    req.teacher = { id: row.id, name: row.name, email: row.email, timezone: row.timezone, settings: withDefaults(row.settings) };
    req.sid = row.token_hash;
    if (row.stale) {
      await db.query(`update sessions set expires_at = now() + interval '${SESSION_DAYS} days' where token_hash = $1`, [row.token_hash]);
      reply.setCookie(COOKIE, token!, cookie(req));
    }
  });

  const signupOpen = async () => opts.signup || !(await db.query('select 1 from teachers limit 1')).length;

  http.get('/api/health', async () => ({ app: 'lessonly', ok: true }));
  http.get('/api/auth/options', async () => ({ signup: await signupOpen() }));

  http.post('/api/auth/register', strict, async (req, reply) => {
    const b = parse(z.object({ name: f.name, email, password, timezone: f.timezone.optional() }), req.body);
    if (!(await signupOpen())) throw new HttpError(403, 'ההרשמה למערכת הזו סגורה.', 'signup_closed');
    const code = newRecoveryCode();
    const rows = await db.query(
      `insert into teachers (name, email, password_hash, recovery_hash, timezone) values ($1,$2,$3,$4,$5) on conflict (email) do nothing returning id`,
      [b.name, b.email, await hashSecret(b.password), await hashSecret(cleanCode(code)), b.timezone ?? 'Asia/Jerusalem']);
    if (!rows.length) throw new HttpError(409, 'כבר קיים חשבון עם האימייל הזה. אפשר להתחבר.', 'email_taken');
    await startSession(req, reply, rows[0].id);
    return { recovery_code: code };
  });

  http.post('/api/auth/login', strict, async (req, reply) => {
    const b = parse(z.object({ email, password: z.string().max(200) }), req.body);
    throttle.check(b.email);
    const t = (await db.query('select id, password_hash from teachers where email = $1', [b.email]))[0];
    // Always do the slow hash, so timing does not reveal which emails exist.
    const ok = await checkSecret(b.password, t?.password_hash ?? (await decoy));
    if (!t || !ok) {
      throttle.fail(b.email);
      throw new HttpError(401, 'האימייל או הסיסמה לא נכונים.', 'bad_login');
    }
    throttle.clear(b.email);
    await startSession(req, reply, t.id);
    return { ok: true };
  });

  http.post('/api/auth/recover', strict, async (req, reply) => {
    const b = parse(z.object({ email, code: z.string().max(60), password }), req.body);
    throttle.check(b.email);
    const t = (await db.query('select id, recovery_hash from teachers where email = $1', [b.email]))[0];
    const ok = await checkSecret(cleanCode(b.code), t?.recovery_hash ?? (await decoy));
    if (!t || !ok) {
      throttle.fail(b.email);
      throw new HttpError(401, 'האימייל או קוד השחזור לא נכונים.', 'bad_code');
    }
    const code = newRecoveryCode();
    await db.query('update teachers set password_hash = $2, recovery_hash = $3 where id = $1', [t.id, await hashSecret(b.password), await hashSecret(cleanCode(code))]);
    await db.query('delete from sessions where teacher_id = $1', [t.id]);
    throttle.clear(b.email);
    await startSession(req, reply, t.id);
    return { recovery_code: code };
  });

  http.post('/api/auth/logout', async (req, reply) => {
    await db.query('delete from sessions where token_hash = $1', [req.sid]);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  http.get('/api/me', async (req): Promise<Me> => ({ ...req.teacher, vapid_public_key: app.vapid.publicKey }));

  http.patch('/api/me', async (req) => {
    const b = parse(z.object({ name: f.name.optional(), timezone: f.timezone.optional(), settings: settingsSchema.partial().optional() }), req.body);
    const t = req.teacher;
    await db.query('update teachers set name = $2, timezone = $3, settings = $4::jsonb where id = $1',
      [t.id, b.name ?? t.name, b.timezone ?? t.timezone, JSON.stringify({ ...t.settings, ...b.settings })]);
    app.poke();
    return { ok: true };
  });

  async function confirmPassword(req: FastifyRequest, value: string) {
    throttle.check(req.teacher.email);
    const t = (await db.query('select password_hash from teachers where id = $1', [req.teacher.id]))[0];
    if (!(await checkSecret(value, t.password_hash))) {
      throttle.fail(req.teacher.email);
      throw new HttpError(403, 'הסיסמה הנוכחית לא נכונה.', 'bad_password');
    }
  }

  http.post('/api/me/password', strict, async (req) => {
    const b = parse(z.object({ current: z.string().max(200), password }), req.body);
    await confirmPassword(req, b.current);
    await db.query('update teachers set password_hash = $2 where id = $1', [req.teacher.id, await hashSecret(b.password)]);
    await db.query('delete from sessions where teacher_id = $1 and token_hash <> $2', [req.teacher.id, req.sid]);
    return { ok: true };
  });

  http.post('/api/me/recovery-code', strict, async (req) => {
    const b = parse(z.object({ current: z.string().max(200) }), req.body);
    await confirmPassword(req, b.current);
    const code = newRecoveryCode();
    await db.query('update teachers set recovery_hash = $2 where id = $1', [req.teacher.id, await hashSecret(cleanCode(code))]);
    return { recovery_code: code };
  });

  http.post('/api/me/delete', strict, async (req, reply) => {
    const b = parse(z.object({ current: z.string().max(200) }), req.body);
    await confirmPassword(req, b.current);
    await db.query('delete from teachers where id = $1', [req.teacher.id]);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });
}
