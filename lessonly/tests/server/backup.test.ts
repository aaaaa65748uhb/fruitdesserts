import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { openDb } from '../../server/db.ts';
import { Client, type Running, startApp } from './helpers.ts';

let r: Running;
before(async () => { r = await startApp(); });
after(() => r.close());

async function filled(run: Running) {
  const c = await Client.signedUp(run);
  const s = await c.student('נועה "לוי" <b>&');
  const l = await c.lesson(s, '2026-03-05');
  await c.post(`/api/lessons/${l}/finish`, { learned: 'שורה\nשנייה', homework: { details: '=1+1', due_on: '2026-03-12' }, payment: { kind: 'partial', amount: 5000, method: 'bit', client_ref: 'ref-12345' } });
  await c.post('/api/lessons', { student_id: s, date: '2026-04-01', start_min: 600, duration: 60, price: 15000, repeat: { every: 2, count: 3 } });
  await c.post(`/api/students/${s}/progress`, { text: 'מתקדמת' });
  await c.patch('/api/me', { settings: { payment_details: 'ביט 050' } });
  return { c, s, l };
}
const picture = async (c: Client) => {
  const s = (await c.get('/api/students'))[0];
  const d = await c.get(`/api/students/${s.id}`);
  return {
    name: d.name, debt: d.debt, credit: d.credit, progress: d.progress.map((p: any) => p.text),
    lessons: d.lessons.map((l: any) => [l.date, l.status, l.pay_status, l.learned, l.homework_count, !!l.series_id]),
    payments: d.payments.map((p: any) => [p.amount, p.method, p.lesson_date]), homework: d.homework.map((h: any) => [h.details, h.lesson_date, h.due_on]),
  };
};

test('a backup restores everything, into the same account and into another', async () => {
  const { c, s } = await filled(r);
  const before = await picture(c);
  const file = JSON.parse((await c.raw('GET', '/api/backup')).body);
  assert.doesNotMatch(JSON.stringify(file), /password|hash|token/);
  await c.del(`/api/students/${s}`);
  assert.equal((await c.get('/api/students')).length, 0);
  assert.deepEqual((await c.post('/api/restore', file)).counts, { students: 1, lessons: 4, payments: 1, homework: 1, student_notes: 1 });
  assert.deepEqual(await picture(c), before);

  await c.patch(`/api/students/${(await c.get('/api/students'))[0].id}`, { name: 'השתנה' });
  const other = await Client.signedUp(r);
  await other.post('/api/restore', file);
  assert.deepEqual(await picture(other), before);
  assert.equal((await other.get('/api/me')).settings.payment_details, 'ביט 050');
  assert.equal((await picture(c)).name, 'השתנה');
});

test('restoring keeps a copy of what was there, and it can be brought back', async () => {
  const { c } = await filled(r);
  const file = JSON.parse((await c.raw('GET', '/api/backup')).body);
  await c.post('/api/students', { name: 'נוסף אחר כך' });
  await c.post('/api/restore', file);
  assert.equal((await c.get('/api/students')).length, 1);
  const copy = (await c.get('/api/snapshots')).find((x: any) => x.kind === 'before_restore');
  assert.equal(copy.counts.students, 2);
  assert.equal(JSON.parse((await c.raw('GET', `/api/snapshots/${copy.id}`)).body).students.length, 2);
  await c.post(`/api/snapshots/${copy.id}/restore`);
  assert.equal((await c.get('/api/students')).length, 2);
  const stranger = await Client.signedUp(r);
  await stranger.get(`/api/snapshots/${copy.id}`, 404);
  await stranger.post(`/api/snapshots/${copy.id}/restore`, {}, 404);
});

test('broken files are refused and change nothing', async () => {
  const { c } = await filled(r);
  const before = await picture(c);
  const file = JSON.parse((await c.raw('GET', '/api/backup')).body);
  for (const bad of [{}, { ...file, app: 'x' }, { ...file, version: 9 }, { ...file, lessons: 'no' }, { ...file, students: [] },
    { ...file, payments: [{ ...file.payments[0], amount: -5 }] }, { ...file, payments: [file.payments[0], file.payments[0]] }]) {
    const res = await c.raw('POST', '/api/restore', bad);
    assert.ok(res.statusCode >= 400, JSON.stringify(bad).slice(0, 80));
    assert.deepEqual(await picture(c), before);
  }
});

test('an automatic copy is kept once a day, seven at most', async () => {
  const { c } = await filled(r);
  const start = r.clock.at.getTime();
  for (let i = 0; i < 10; i++) {
    r.clock.at = new Date(start + i * 86400_000);
    await c.get('/api/dashboard');
    await c.get('/api/dashboard');
  }
  r.clock.at = new Date(start);
  assert.equal((await c.get('/api/snapshots')).filter((x: any) => x.kind === 'auto').length, 7);
});

test('the Excel export holds real numbers, dates and safe text', async () => {
  const { c } = await filled(r);
  const res = await c.raw('GET', '/api/export.xlsx?year=2026&month=3');
  assert.match(String(res.headers['content-type']), /spreadsheetml/);
  const files = unzipSync(new Uint8Array(res.rawPayload));
  const lessons = strFromU8(files['xl/worksheets/sheet2.xml']!);
  assert.match(lessons, /rightToLeft="1"/);
  assert.match(lessons, /נועה &quot;לוי&quot; &lt;b&gt;&amp;/);
  assert.match(lessons, /<v>46086<\/v>/); // 2026-03-05
  assert.equal(lessons.match(/<row /g)!.length, 2); // header and the one lesson in March
  assert.match(strFromU8(files['xl/worksheets/sheet3.xml']!), /<v>50<\/v>/);
  assert.equal((await c.raw('GET', '/api/export.xlsx')).statusCode, 200);
});

test('data survives closing and reopening the embedded database', { skip: !!process.env.TEST_DATABASE_URL }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lessonly-db-'));
  let db = await openDb({ dir });
  await db.query(`insert into teachers (email, name, password_hash, recovery_hash) values ('a@b.co', 'דנה', 'x', 'y')`);
  await db.close();
  db = await openDb({ dir });
  assert.equal((await db.query('select name from teachers'))[0].name, 'דנה');
  await db.close();
  rmSync(dir, { recursive: true });
});
