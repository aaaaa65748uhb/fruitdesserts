import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Client, type Running, startApp } from './helpers.ts';

let r: Running;
before(async () => { r = await startApp(); });
after(() => r.close());

test('finish lesson: diary, student file and payments all update at once', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const l = await c.lesson(s, '2026-03-10', 600);
  await c.post(`/api/lessons/${l}/finish`, {
    learned: 'משוואות', topics: 'נעלם אחד', improve: 'סימנים', notes: 'היה טוב',
    homework: { details: 'עמוד 42', due_on: '2026-03-17' }, payment: { kind: 'full', method: 'bit' },
  });
  const d = await c.get(`/api/lessons/${l}`);
  assert.equal(d.status, 'completed');
  assert.equal(d.pay_status, 'paid');
  assert.equal(d.learned, 'משוואות');
  assert.ok(d.documented_at);
  assert.deepEqual([d.payments[0].amount, d.payments[0].method, d.payments[0].paid_on], [15000, 'bit', '2026-03-10']);
  assert.deepEqual([d.homework[0].details, d.homework[0].given_on, d.homework[0].due_on], ['עמוד 42', '2026-03-10', '2026-03-17']);
  const st = await c.get(`/api/students/${s}`);
  assert.deepEqual([st.debt, st.credit, st.lessons_done, st.payments.length, st.homework.length, st.last_method], [0, 0, 1, 1, 1, 'bit']);
  const dash = await c.get('/api/dashboard');
  assert.deepEqual([dash.income_month, dash.debt_total, dash.lessons_today.length, dash.to_document.length], [15000, 0, 1, 0]);
});

test('finishing twice does not duplicate the payment or the homework', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const l = await c.lesson(s, '2026-03-10', 600);
  const full = { learned: 'א', homework: { details: 'ב', due_on: null }, payment: { kind: 'full', method: 'cash' } };
  await Promise.all([c.post(`/api/lessons/${l}/finish`, full), c.post(`/api/lessons/${l}/finish`, full)]);
  let d = await c.get(`/api/lessons/${l}`);
  assert.deepEqual([d.payments.length, d.homework.length], [1, 1]);

  const l2 = await c.lesson(s, '2026-03-11', 600);
  const partial = { homework: null, payment: { kind: 'partial', method: 'cash', amount: 5000, client_ref: 'same-form-1' } };
  await c.post(`/api/lessons/${l2}/finish`, partial);
  await c.post(`/api/lessons/${l2}/finish`, partial);
  d = await c.get(`/api/lessons/${l2}`);
  assert.deepEqual([d.pay_status, d.paid, d.payments.length], ['partial', 5000, 1]);
});

test('editing the documentation can drop pending homework but keeps homework already handed in', async () => {
  const c = await Client.signedUp(r);
  const l = await c.lesson(await c.student(), '2026-03-10', 600);
  const save = (homework: unknown) => c.post(`/api/lessons/${l}/finish`, { learned: 'א', homework, payment: null });
  await save({ details: 'ישן', due_on: null });
  await save({ details: 'חדש', due_on: '2026-03-20' });
  let hw = (await c.get(`/api/lessons/${l}`)).homework;
  assert.deepEqual([hw.length, hw[0].details], [1, 'חדש']);
  await save(null);
  assert.equal((await c.get(`/api/lessons/${l}`)).homework.length, 0);
  await save({ details: 'שוב', due_on: null });
  hw = (await c.get(`/api/lessons/${l}`)).homework;
  await c.patch(`/api/homework/${hw[0].id}`, { status: 'submitted' });
  await save(null);
  assert.equal((await c.get(`/api/lessons/${l}`)).homework.length, 1);
});

test('a failed save changes nothing', async () => {
  const c = await Client.signedUp(r);
  const l = await c.lesson(await c.student(), '2026-03-10', 600);
  await c.post(`/api/lessons/${l}/finish`, { learned: 'א', homework: { details: '  ', due_on: null }, payment: { kind: 'full', method: 'bit' } }, 400);
  const d = await c.get(`/api/lessons/${l}`);
  assert.deepEqual([d.status, d.learned, d.payments.length], ['scheduled', '', 0]);
});

test('a new student can be created while booking', async () => {
  const c = await Client.signedUp(r);
  const out = await c.post('/api/lessons', { new_student: { name: 'איתי', phone: '052' }, date: '2026-03-12', start_min: 600, duration: 45, price: 12000 });
  const s = await c.get(`/api/students/${out.student_id}`);
  assert.deepEqual([s.name, s.price, s.duration, s.lessons.length, s.next_date], ['איתי', 12000, 45, 1, '2026-03-12']);
});

test('overlapping lessons are reported, and allowed when confirmed', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const first = await c.lesson(s, '2026-03-12', 600);
  const body = { student_id: s, date: '2026-03-12', start_min: 630, duration: 60, price: 0 };
  const e = await c.post('/api/lessons', body, 409);
  assert.deepEqual([e.error, e.conflicts[0].id], ['conflict', first]);
  await c.post('/api/lessons', { ...body, start_min: 660 }); // back to back is fine
  await c.post('/api/lessons', { ...body, force: true });
  await c.post(`/api/lessons/${first}/status`, { status: 'cancelled' });
  const other = await c.lesson(s, '2026-03-13', 600);
  await c.patch(`/api/lessons/${other}`, { date: '2026-03-12', start_min: 570, duration: 60 }); // the cancelled slot is free again
  await c.patch(`/api/lessons/${other}`, { start_min: 640 }, 409);
});

test('weekly series: create, move and cancel from a lesson onwards', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const out = await c.post('/api/lessons', { student_id: s, date: '2026-03-15', start_min: 1020, duration: 60, price: 15000, repeat: { every: 1, count: 6 } });
  assert.equal(out.count, 6);
  const all = () => c.get(`/api/lessons?student=${s}`);
  let list = await all();
  assert.deepEqual(list.map((l: any) => l.date), ['2026-03-15', '2026-03-22', '2026-03-29', '2026-04-05', '2026-04-12', '2026-04-19']);
  assert.equal((await c.get(`/api/lessons/${list[2].id}`)).series_following, 3);
  await c.patch(`/api/lessons/${list[1].id}`, { date: '2026-03-23', start_min: 900, scope: 'following' });
  list = await all();
  assert.deepEqual(list.map((l: any) => `${l.date} ${l.start_min}`), ['2026-03-15 1020', '2026-03-23 900', '2026-03-30 900', '2026-04-06 900', '2026-04-13 900', '2026-04-20 900']);
  assert.equal((await c.post(`/api/lessons/${list[4].id}/status`, { status: 'cancelled', scope: 'following' })).count, 2);
  assert.equal((await c.del(`/api/lessons/${list[2].id}?scope=following`)).count, 2);
  assert.deepEqual((await all()).map((l: any) => l.status), ['scheduled', 'scheduled', 'cancelled', 'cancelled']);
});

test('homework moves through its statuses and keeps the dates', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const { id } = await c.post('/api/homework', { student_id: s, details: 'קריאה', due_on: '2026-03-09' });
  assert.equal((await c.get('/api/homework?overdue=1')).length, 1);
  assert.equal((await c.get('/api/dashboard')).homework_overdue, 1);
  await c.patch(`/api/homework/${id}`, { status: 'submitted' });
  assert.equal((await c.get('/api/dashboard')).homework_review[0].id, id);
  await c.patch(`/api/homework/${id}`, { status: 'reviewed', grade: '95', feedback: 'יפה' });
  const h = (await c.get('/api/homework?status=reviewed'))[0];
  assert.deepEqual([h.submitted_on, h.reviewed_on, h.grade, h.feedback, h.overdue], ['2026-03-10', '2026-03-10', '95', 'יפה', false]);
  await c.patch(`/api/homework/${id}`, { status: 'pending' });
  assert.equal((await c.get('/api/homework'))[0].submitted_on, null);
});

test('students: edit, new price for future lessons only, archive, notes, delete', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const done = await c.lesson(s, '2026-03-01');
  await c.post(`/api/lessons/${done}/status`, { status: 'completed' });
  const next = await c.lesson(s, '2026-03-20');
  await c.patch(`/api/students/${s}`, { price: 20000, apply_price: true, email: 'n@example.com' });
  assert.equal((await c.get(`/api/lessons/${done}`)).price, 15000);
  assert.equal((await c.get(`/api/lessons/${next}`)).price, 20000);
  const { id } = await c.post(`/api/students/${s}/progress`, { text: 'שיפור יפה' });
  await c.patch(`/api/progress/${id}`, { text: 'שיפור גדול' });
  assert.equal((await c.get(`/api/students/${s}`)).progress[0].text, 'שיפור גדול');
  await c.del(`/api/progress/${id}`);
  await c.patch(`/api/students/${s}`, { archived: true });
  assert.equal((await c.get('/api/students')).length, 0);
  assert.equal((await c.get('/api/students?show=archived')).length, 1);
  await c.del(`/api/students/${s}`);
  assert.equal((await c.get('/api/lessons')).length, 0);
});

test('search and filters, including characters that are special in SQL', async () => {
  const c = await Client.signedUp(r);
  const a = await c.student('רוני כהן');
  const b = await c.student('עומר 100%_', { subject: 'אנגלית' });
  const l = await c.lesson(a, '2026-03-02');
  await c.post(`/api/lessons/${l}/finish`, { learned: 'שברים', homework: { details: 'דף שברים', due_on: null }, payment: null });
  await c.post('/api/payments', { student_id: b, amount: 5000, method: 'paybox', note: 'מקדמה' });
  const all = await c.get('/api/search?q=שברים');
  assert.deepEqual([all.students.length, all.lessons.length, all.homework.length], [0, 1, 1]);
  assert.equal((await c.get(`/api/search?q=${encodeURIComponent('100%_')}`)).students.length, 1);
  assert.equal((await c.get(`/api/search?q=${encodeURIComponent('%')}`)).students.length, 1);
  assert.equal((await c.get('/api/search?q=מקדמה')).payments.length, 1);
  assert.equal((await c.get('/api/students?debt=1')).length, 1);
  assert.equal((await c.get('/api/students?subject=אנגלית')).length, 1);
  assert.equal((await c.get('/api/payments?method=paybox&from=2026-03-01&to=2026-03-31')).length, 1);
  assert.equal((await c.get('/api/payments?method=cash')).length, 0);
  assert.equal((await c.get('/api/lessons?pay=open')).length, 1);
  assert.equal((await c.get('/api/lessons?from=2026-03-03')).length, 0);
});

test('invalid values are refused', async () => {
  const c = await Client.signedUp(r);
  const s = await c.student();
  const ok = { student_id: s, date: '2026-03-12', start_min: 600, duration: 60, price: 100 };
  for (const bad of [{ date: '2026-02-30' }, { start_min: 1440 }, { duration: 0 }, { price: -1 }, { price: 1.5 }, { student_id: 'x' }]) await c.post('/api/lessons', { ...ok, ...bad }, 400);
  await c.post('/api/payments', { student_id: s, amount: 0, method: 'bit' }, 400);
  await c.post('/api/payments', { student_id: s, amount: 100, method: 'cheque' }, 400);
  await c.get('/api/lessons/not-an-id', 400);
});
