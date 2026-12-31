import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Client, type Running, startApp } from './helpers.ts';

let r: Running;
before(async () => { r = await startApp(); });
after(() => r.close());

test('sign up, sign out and sign in', async () => {
  const c = await Client.signedUp(r, 'דנה');
  assert.equal((await c.get('/api/me')).name, 'דנה');
  await c.post('/api/auth/logout');
  await c.get('/api/me', 401);
  await c.post('/api/auth/login', { email: c.email, password: 'wrong' }, 401);
  await c.post('/api/auth/login', { email: c.email.toUpperCase(), password: 'correct horse' });
  assert.equal((await c.get('/api/me')).email, c.email);
});

test('an old cookie stops working after sign out', async () => {
  const c = await Client.signedUp(r);
  const old = c.cookie;
  await c.post('/api/auth/logout');
  c.cookie = old;
  await c.get('/api/me', 401);
});

test('the session cookie is hidden from scripts, and secure behind https', async () => {
  const res = await r.app.http.inject({ method: 'POST', url: '/api/auth/register', headers: { 'x-lessonly': '1' }, payload: { name: 'a', email: 'cookie@example.com', password: '12345678' } });
  assert.match(String(res.headers['set-cookie']), /HttpOnly; SameSite=Lax/);
  assert.doesNotMatch(String(res.headers['set-cookie']), /Secure/);
  const p = await startApp({ proxies: 1 });
  const s = await p.app.http.inject({ method: 'POST', url: '/api/auth/register', headers: { 'x-lessonly': '1', 'x-forwarded-proto': 'https', 'x-forwarded-for': '1.2.3.4' }, payload: { name: 'a', email: 'b@example.com', password: '12345678' } });
  assert.match(String(s.headers['set-cookie']), /Secure/);
  await p.close();
});

test('bad sign-up input is refused in Hebrew; a taken email is refused', async () => {
  const c = new Client(r);
  assert.match((await c.post('/api/auth/register', { name: 'א', email: 'x@example.com', password: 'short' }, 400)).message, /8 תווים/);
  assert.match((await c.post('/api/auth/register', { name: 'א', email: 'nope', password: 'long enough' }, 400)).message, /אימייל/);
  const taken = await Client.signedUp(r);
  await c.post('/api/auth/register', { name: 'א', email: taken.email, password: 'long enough' }, 409);
});

test('the recovery code resets the password once and signs other devices out', async () => {
  const c = await Client.signedUp(r);
  const other = new Client(r);
  await other.post('/api/auth/recover', { email: c.email, code: 'AAAAA-AAAAA', password: 'new password' }, 401);
  const { recovery_code } = await other.post('/api/auth/recover', { email: c.email, code: c.code.toLowerCase().replaceAll('-', ' '), password: 'new password' });
  assert.notEqual(recovery_code, c.code);
  await c.get('/api/me', 401);
  await other.post('/api/auth/recover', { email: c.email, code: c.code, password: 'again again' }, 401);
  await other.post('/api/auth/login', { email: c.email, password: 'new password' });
});

test('changing the password needs the current one', async () => {
  const c = await Client.signedUp(r);
  await c.post('/api/me/password', { current: 'nope', password: 'brand new one' }, 403);
  await c.post('/api/me/password', { current: 'correct horse', password: 'brand new one' });
  await c.get('/api/me');
  await new Client(r).post('/api/auth/login', { email: c.email, password: 'brand new one' });
});

test('repeated wrong passwords lock the account for a while', async () => {
  const c = await Client.signedUp(r);
  for (let i = 0; i < 12; i++) await c.post('/api/auth/login', { email: c.email, password: 'bad' }, 401);
  await c.post('/api/auth/login', { email: c.email, password: 'correct horse' }, 429);
});

test('a change without the app header is blocked', async () => {
  const c = await Client.signedUp(r);
  const res = await c.raw('POST', '/api/students', { name: 'א' }, { 'x-lessonly': '' });
  assert.equal(res.statusCode, 403);
});

test('everything but the sign-in endpoints needs a session', async () => {
  const c = new Client(r);
  for (const url of ['/api/students', '/api/lessons', '/api/payments', '/api/homework', '/api/dashboard', '/api/backup', '/api/export.xlsx', '/api/reports?year=2026', '/api/search?q=a', '/api/notifications', '/api/snapshots']) await c.get(url, 401);
});

test('one teacher cannot see or change what belongs to another', async () => {
  const a = await Client.signedUp(r);
  const b = await Client.signedUp(r);
  const s = await a.student();
  const l = await a.lesson(s, '2026-03-01');
  const p = (await a.post('/api/payments', { student_id: s, amount: 100, method: 'bit' })).id;
  const h = (await a.post('/api/homework', { student_id: s, details: 'א' })).id;
  const mine = await b.student('שלי');
  for (const url of [`/api/students/${s}`, `/api/lessons/${l}`]) await b.get(url, 404);
  await b.patch(`/api/students/${s}`, { name: 'x' }, 404);
  await b.patch(`/api/lessons/${l}`, { price: 1 }, 404);
  await b.post(`/api/lessons/${l}/status`, { status: 'completed' }, 404);
  await b.post(`/api/lessons/${l}/finish`, { homework: null, payment: null }, 404);
  await b.post(`/api/lessons/${l}/pay`, { method: 'bit' }, 404);
  await b.post(`/api/lessons/${l}/unpay`, {}, 404);
  await b.patch(`/api/payments/${p}`, { amount: 5 }, 404);
  await b.patch(`/api/homework/${h}`, { status: 'reviewed' }, 404);
  await b.post('/api/lessons', { student_id: s, date: '2026-03-02', start_min: 600, duration: 60, price: 1 }, 404);
  await b.post('/api/payments', { student_id: s, amount: 100, method: 'bit' }, 404);
  await b.post('/api/payments', { student_id: mine, lesson_id: l, amount: 100, method: 'bit' }, 404);
  await b.post('/api/homework', { student_id: mine, lesson_id: l, details: 'א' }, 404);
  await b.post(`/api/students/${s}/progress`, { text: 'א' }, 404);
  const my = await b.lesson(mine, '2026-03-03');
  await b.patch(`/api/lessons/${my}`, { student_id: s }, 404);
  for (const url of [`/api/students/${s}`, `/api/lessons/${l}`, `/api/payments/${p}`, `/api/homework/${h}`]) await b.del(url, 404);
  assert.equal((await b.get('/api/search?q=נועה')).students.length, 0);
  assert.equal((await a.get(`/api/students/${s}`)).name, 'נועה לוי');
});

test('deleting the account removes everything', async () => {
  const c = await Client.signedUp(r);
  await c.lesson(await c.student(), '2026-03-01');
  await c.post('/api/me/delete', { current: 'bad' }, 403);
  await c.post('/api/me/delete', { current: 'correct horse' });
  await c.post('/api/auth/login', { email: c.email, password: 'correct horse' }, 401);
});

test('sign-up can be closed once the first account exists', async () => {
  const p = await startApp({ signup: false });
  const c = await Client.signedUp(p);
  assert.equal((await c.get('/api/auth/options')).signup, false);
  await new Client(p).post('/api/auth/register', { name: 'א', email: 'late@example.com', password: 'long enough' }, 403);
  await p.close();
});
