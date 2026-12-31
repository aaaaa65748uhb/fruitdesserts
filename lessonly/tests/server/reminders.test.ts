import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createECDH, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import https from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { nowIn, zonedToEpoch } from '../../shared/time.ts';
import { startScheduler } from '../../server/reminders.ts';
import { Client, type Running, startApp } from './helpers.ts';

let r: Running;
before(async () => { r = await startApp(); });
after(() => r.close());
const list = (c: Client, kind?: string) => c.get('/api/notifications').then((n: any[]) => n.filter((x) => !kind || x.kind === kind));
const at = (iso: string) => { r.clock.at = new Date(iso); };

test('wall-clock times convert correctly on both sides of a clock change', () => {
  assert.deepEqual(nowIn('Asia/Jerusalem', new Date('2026-03-10T10:00:00Z')), { date: '2026-03-10', min: 720 });
  assert.equal(new Date(zonedToEpoch('2026-03-10', 720, 'Asia/Jerusalem')).toISOString(), '2026-03-10T10:00:00.000Z');
  assert.equal(new Date(zonedToEpoch('2026-07-10', 720, 'Asia/Jerusalem')).toISOString(), '2026-07-10T09:00:00.000Z');
  assert.equal(new Date(zonedToEpoch('2026-03-27', 180, 'Asia/Jerusalem')).toISOString(), '2026-03-27T00:00:00.000Z');
});

test('a lesson reminder appears inside the chosen window, once, and again if the lesson moves', async () => {
  at('2026-03-10T10:00:00Z'); // 12:00
  const c = await Client.signedUp(r);
  const l = await c.lesson(await c.student(), '2026-03-10', 12 * 60 + 45);
  assert.equal((await list(c)).length, 0);
  at('2026-03-10T10:16:00Z');
  const [n] = await list(c);
  assert.match(n.title, /נועה לוי בעוד 29 דקות/);
  assert.equal((await list(c)).length, 1);
  await c.patch(`/api/lessons/${l}`, { start_min: 12 * 60 + 40 });
  assert.equal((await list(c)).length, 2);
  await c.post('/api/notifications/read', { id: n.id });
  assert.equal((await list(c)).filter((x: any) => !x.read_at).length, 1);
  await c.post('/api/notifications/read');
  assert.equal((await list(c)).filter((x: any) => !x.read_at).length, 0);
});

test('cancelled lessons are not announced, and the reminder can be turned off', async () => {
  at('2026-03-10T10:00:00Z');
  const c = await Client.signedUp(r);
  const s = await c.student();
  await c.post(`/api/lessons/${await c.lesson(s, '2026-03-10', 730)}/status`, { status: 'cancelled' });
  await c.patch('/api/me', { settings: { lesson_reminder_min: null } });
  await c.lesson(s, '2026-03-10', 740);
  assert.equal((await list(c)).length, 0);
  await c.patch('/api/me', { settings: { lesson_reminder_min: 60 } });
  assert.equal((await list(c)).length, 1);
});

test('payment reminders wait for the chosen day and hour, then repeat weekly', async () => {
  at('2026-03-10T10:00:00Z');
  const c = await Client.signedUp(r);
  const s = await c.student();
  await c.post(`/api/lessons/${await c.lesson(s, '2026-03-09')}/status`, { status: 'completed' });
  at('2026-03-11T17:00:00Z');
  assert.equal((await list(c, 'payment')).length, 0); // only two days old
  at('2026-03-12T15:00:00Z');
  assert.equal((await list(c, 'payment')).length, 0); // 17:00, before the daily hour
  at('2026-03-12T16:01:00Z');
  const [n] = await list(c, 'payment');
  assert.match(n.title, /נועה לוי/);
  assert.match(n.body, /₪150 עבור שיעור אחד/);
  at('2026-03-14T17:00:00Z');
  assert.equal((await list(c, 'payment')).length, 1);
  at('2026-03-19T16:01:00Z');
  assert.equal((await list(c, 'payment')).length, 2);
});

test('late homework is announced once', async () => {
  at('2026-03-10T10:00:00Z');
  const c = await Client.signedUp(r);
  const s = await c.student();
  await c.post('/api/homework', { student_id: s, details: 'עמוד 7', due_on: '2026-03-10' });
  at('2026-03-10T17:00:00Z');
  assert.equal((await list(c, 'homework')).length, 0); // due today is not late yet
  at('2026-03-11T17:00:00Z');
  assert.equal((await list(c, 'homework'))[0].body, 'עמוד 7');
  at('2026-03-12T17:00:00Z');
  assert.equal((await list(c, 'homework')).length, 1);
});

test('push: the scheduler sends an encrypted message the browser can open, and forgets dead subscriptions', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lessonly-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
  const cert = readFileSync(join(dir, 'cert.pem'));
  const got: { path: string; auth: string; body: Buffer }[] = [];
  const service = https.createServer({ cert, key: readFileSync(join(dir, 'key.pem')) }, (req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (d) => parts.push(d)).on('end', () => {
      got.push({ path: req.url!, auth: String(req.headers.authorization), body: Buffer.concat(parts) });
      res.writeHead(req.url === '/dead' ? 410 : 201).end();
    });
  });
  await new Promise<void>((ok) => service.listen(0, ok));
  const port = (service.address() as any).port;
  (https.globalAgent.options as any).ca = cert;

  const p = await startApp({ pushHosts: /^https:\/\/localhost/ });
  const c = await Client.signedUp(p);
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  const keys = { p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url') };
  await c.post('/api/push', { endpoint: `https://localhost:${port}/live`, keys });
  await c.post('/api/push', { endpoint: `https://localhost:${port}/dead`, keys });
  await c.lesson(await c.student(), '2026-03-10', 12 * 60 + 20);
  const stop = startScheduler(p.app);
  for (let i = 0; i < 100 && got.length < 2; i++) await new Promise((ok) => setTimeout(ok, 50));
  stop();
  const live = got.find((g) => g.path === '/live')!;
  assert.match(live.auth, /^vapid t=/);
  const ece = createRequire(import.meta.url)('http_ece');
  const message = JSON.parse(ece.decrypt(live.body, { version: 'aes128gcm', privateKey: ecdh, authSecret: keys.auth }).toString());
  assert.match(message.title, /שיעור עם נועה לוי בעוד 20 דקות/);
  assert.match(message.url, /^\/\?lesson=/);
  await new Promise((ok) => setTimeout(ok, 100));
  assert.deepEqual((await p.db.query('select endpoint from push_subscriptions')).map((x) => x.endpoint), [`https://localhost:${port}/live`]);
  assert.deepEqual(await c.post('/api/push/test'), { sent: 1, total: 1 });
  await p.close();
  service.close();
});

test('push subscriptions to unknown addresses are refused', async () => {
  const c = await Client.signedUp(r);
  for (const endpoint of ['https://localhost/x', 'https://169.254.169.254/x', 'https://evil.example/fcm.googleapis.com/']) {
    await c.post('/api/push', { endpoint, keys: { p256dh: 'a', auth: 'b' } }, 400);
  }
  await c.post('/api/push', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'a', auth: 'b' } });
});
