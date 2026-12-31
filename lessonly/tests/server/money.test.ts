import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Client, type Running, startApp } from './helpers.ts';

let r: Running;
before(async () => { r = await startApp(); });
after(() => r.close());

const done = (c: Client, id: string) => c.post(`/api/lessons/${id}/status`, { status: 'completed' });
const states = async (c: Client, s: string) => (await c.get(`/api/lessons?student=${s}`)).map((l: any) => `${l.pay_status}:${l.paid}`);

test('a scheduled lesson is not a debt; a completed one is; paying clears it', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const l = await c.lesson(s, '2026-03-09');
  assert.equal((await c.get(`/api/students/${s}`)).debt, 0);
  await done(c, l);
  assert.equal((await c.get(`/api/students/${s}`)).debt, 15000);
  await c.post(`/api/lessons/${l}/pay`, { method: 'transfer' });
  await c.post(`/api/lessons/${l}/pay`, { method: 'transfer' }); // a second press adds nothing
  const st = await c.get(`/api/students/${s}`);
  assert.deepEqual([st.debt, st.credit, st.payments.length], [0, 0, 1]);
  await c.post(`/api/lessons/${l}/unpay`);
  assert.equal((await c.get(`/api/students/${s}`)).debt, 15000);
});

test('a general payment covers the oldest lessons first and the rest becomes credit', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  for (const d of ['2026-03-01', '2026-03-02', '2026-03-03']) await done(c, await c.lesson(s, d));
  const { id } = await c.post('/api/payments', { student_id: s, amount: 25000, method: 'cash' });
  assert.deepEqual(await states(c, s), ['paid:15000', 'partial:10000', 'unpaid:0']);
  assert.equal((await c.get(`/api/students/${s}`)).debt, 20000);
  await c.patch(`/api/payments/${id}`, { amount: 50000 });
  assert.deepEqual(await states(c, s), ['paid:15000', 'paid:15000', 'paid:15000']);
  assert.deepEqual([(await c.get(`/api/students/${s}`)).debt, (await c.get(`/api/students/${s}`)).credit], [0, 5000]);
  await c.del(`/api/payments/${id}`);
  assert.deepEqual(await states(c, s), ['unpaid:0', 'unpaid:0', 'unpaid:0']);
});

test('a payment tied to a lesson stays with it; only the surplus moves on', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const a = await c.lesson(s, '2026-03-01'), b = await c.lesson(s, '2026-03-02');
  await done(c, a); await done(c, b);
  await c.post('/api/payments', { student_id: s, lesson_id: b, amount: 20000, method: 'cash' });
  assert.deepEqual(await states(c, s), ['partial:5000', 'paid:15000']);
});

test('credit is used automatically by the next lesson', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  await c.post('/api/payments', { student_id: s, amount: 30000, method: 'cash' });
  assert.equal((await c.get(`/api/students/${s}`)).credit, 30000);
  const l = await c.lesson(s, '2026-03-05');
  await c.post(`/api/lessons/${l}/finish`, { homework: null, payment: { kind: 'full', method: 'cash' } });
  const st = await c.get(`/api/students/${s}`);
  assert.deepEqual([st.credit, st.debt, st.payments.length], [15000, 0, 1]);
});

test('money set aside for one lesson is not offered as credit for another', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const a = await c.lesson(s, '2026-03-05'), b = await c.lesson(s, '2026-03-12');
  await c.post('/api/payments', { student_id: s, lesson_id: b, amount: 15000, method: 'cash' });
  assert.equal((await c.get(`/api/lessons/${a}`)).credit, 0);
  assert.equal((await c.get(`/api/lessons/${b}`)).paid, 15000);
  await c.post('/api/payments', { student_id: s, amount: 4000, method: 'cash' });
  assert.equal((await c.get(`/api/lessons/${a}`)).credit, 4000);
});

test('long lists keep the newest rows, and any single row can still be opened', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  for (const d of ['2026-03-01', '2026-03-02', '2026-03-03']) {
    await done(c, await c.lesson(s, d));
    await c.post('/api/payments', { student_id: s, amount: 15000, method: 'cash', paid_on: d });
  }
  assert.deepEqual((await c.get('/api/lessons?order=desc&limit=2')).map((l: any) => l.date), ['2026-03-03', '2026-03-02']);
  assert.deepEqual((await c.get('/api/payments?limit=2')).map((p: any) => p.paid_on), ['2026-03-03', '2026-03-02']);
  const oldest = (await c.get('/api/payments')).at(-1);
  assert.deepEqual((await c.get(`/api/payments?id=${oldest.id}`)).map((p: any) => p.paid_on), ['2026-03-01']);
});

test('paying in advance for a scheduled lesson', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const l = await c.lesson(s, '2026-03-25');
  await c.post(`/api/lessons/${l}/pay`, { method: 'bit' });
  assert.equal((await c.get(`/api/lessons/${l}`)).pay_status, 'paid');
  assert.equal((await c.get(`/api/students/${s}`)).credit, 15000);
  await done(c, l);
  assert.deepEqual([(await c.get(`/api/students/${s}`)).credit, (await c.get(`/api/students/${s}`)).debt], [0, 0]);
});

test('cancelled lessons are free unless charged on purpose; a payment for one becomes credit', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const l = await c.lesson(s, '2026-03-09');
  await c.post(`/api/lessons/${l}/status`, { status: 'cancelled', charge: true, reason: 'ביטול ברגע האחרון' });
  let d = await c.get(`/api/lessons/${l}`);
  assert.deepEqual([d.pay_status, d.charge, d.status_reason], ['unpaid', 15000, 'ביטול ברגע האחרון']);
  await c.post(`/api/lessons/${l}/pay`, { method: 'cash' });
  await c.post(`/api/lessons/${l}/status`, { status: 'no_show' });
  d = await c.get(`/api/lessons/${l}`);
  assert.deepEqual([d.pay_status, d.charge], ['none', 0]);
  assert.equal((await c.get(`/api/students/${s}`)).credit, 15000);
  await c.del(`/api/lessons/${l}`);
  const st = await c.get(`/api/students/${s}`);
  assert.deepEqual([st.credit, st.payments[0].lesson_id], [15000, null]);
});

test('moving a lesson to another student takes its payment along', async () => {
  const c = await Client.signedUp(r);
  const a = await c.student('א'), b = await c.student('ב');
  const l = await c.lesson(a, '2026-03-09');
  await done(c, l);
  await c.post(`/api/lessons/${l}/pay`, { method: 'cash' });
  await c.patch(`/api/lessons/${l}`, { student_id: b });
  assert.equal((await c.get(`/api/students/${a}`)).payments.length, 0);
  assert.deepEqual([(await c.get(`/api/students/${b}`)).payments.length, (await c.get(`/api/students/${b}`)).debt], [1, 0]);
});

test('the same payment form sent twice is recorded once', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const body = { student_id: s, amount: 7000, method: 'bit', client_ref: 'form-abc-1' };
  const [x, y] = [await c.post('/api/payments', body), await c.post('/api/payments', body)];
  assert.equal(x.id, y.id);
  assert.equal((await c.get('/api/payments')).length, 1);
});

test('reports add up, by month and by year', async () => {
  const c = await Client.signedUp(r);
  const a = await c.student('א'), b = await c.student('ב', { price: 10000 });
  for (const [s, d, price] of [[a, '2026-01-10', 15000], [a, '2026-02-10', 15000], [b, '2026-02-11', 10000]] as const) await done(c, await c.lesson(s, d, 960, { price }));
  await c.post(`/api/lessons/${await c.lesson(b, '2026-02-12')}/status`, { status: 'cancelled' });
  await c.lesson(b, '2026-02-20'); // still scheduled: not counted
  await c.post('/api/payments', { student_id: a, amount: 15000, method: 'bit', paid_on: '2026-01-31' });
  await c.post('/api/payments', { student_id: a, amount: 5000, method: 'cash', paid_on: '2026-02-28' });
  await c.post('/api/payments', { student_id: b, amount: 2000, method: 'bit', paid_on: '2025-12-31' });
  const y = await c.get('/api/reports?year=2026');
  assert.deepEqual(y.totals, { received: 20000, value: 40000, completed: 3, missed: 1, students: 2, hours_min: 180, prev_received: 2000 });
  assert.deepEqual(y.months.slice(0, 3).map((m: any) => [m.received, m.value, m.completed, m.missed, m.students]), [[15000, 15000, 1, 0, 1], [5000, 25000, 2, 1, 2], [0, 0, 0, 0, 0]]);
  assert.deepEqual(y.years, [2026, 2025]);
  assert.equal(y.debt_total, 10000 + 8000);
  const feb = await c.get('/api/reports?year=2026&month=2');
  assert.deepEqual([feb.totals.received, feb.totals.prev_received, feb.methods.length, feb.methods[0].method], [5000, 15000, 1, 'cash']);
});
