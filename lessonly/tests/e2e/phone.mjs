// What only the phone edition does: no server, everything kept on the device.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { day, freePort, root, startFiles, User } from './kit.mjs';

const app = (u) => u.base.replace('#', '');
const start = async (u, name) => { await u.p.getByLabel('איך קוראים לך?').fill(name); await u.p.getByRole('button', { name: 'מתחילים' }).click(); await u.main().waitFor(); };
const names = (u) => u.get('/api/students').then((l) => l.map((s) => s.name));
const kept = (u) => u.p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((ok) => { const t = setInterval(() => { if (navigator.serviceWorker.controller) { clearInterval(t); ok(true); } }, 50); })));

/** First opening, then closing, no internet at all, and wiping. */
export async function device(b, url) {
  const u = await User.open(b, url, { name: 'device', phone: true }), { p } = u;
  const sent = [];
  p.on('request', (r) => sent.push([r.method(), r.url(), r.postData()]));
  await p.goto(url);
  await p.getByRole('button', { name: 'מתחילים' }).click();
  await p.locator('.auth [role=alert], .auth .error').first().waitFor();
  assert.equal(await u.get('/api/me'), null, 'no diary without a name');
  await start(u, 'שיר כהן');
  await u.see('היומן מוכן לשיעור הראשון');
  await u.fits('first screen');
  const id = await u.addStudent('נועה לוי');
  await kept(u);

  // No internet: a new window of the closed app opens, shows the data and saves.
  await u.ctx.setOffline(true);
  await p.close();
  u.p = await u.ctx.newPage(); u.p.setDefaultTimeout(7000);
  u.p.on('pageerror', (e) => u.problems.push(`script error: ${e.message}`));
  await u.p.goto(url);
  await u.main().waitFor();
  assert.deepEqual(await names(u), ['נועה לוי']);
  await u.p.goto(`${url}/students/${id}`);
  await u.see('נועה לוי');
  await u.addLesson(id, day(1), 600);
  await u.reload();
  assert.equal((await u.get(`/api/lessons?from=${day(1)}&to=${day(1)}`)).length, 1, 'saved without internet');
  for (const x of ['calendar', 'homework', 'payments', 'reports', 'settings']) { await u.p.goto(`${url}/${x}`); await u.p.locator('h1').first().waitFor(); await u.p.waitForTimeout(150); assert.equal(await u.p.getByText('לא הצלחנו לטעון').count() + await u.main().locator('.skeleton').count(), 0, x); }
  await u.ctx.setOffline(false);

  // Nothing ever left the device: only files were read, only from our own address.
  assert.ok(sent.length > 5);
  for (const [m, to, body] of sent) assert.ok(m === 'GET' && !body && (to.startsWith(app(u)) || to === 'about:blank'), `${m} ${to}`);

  // Wiping asks first, and then really wipes.
  await u.p.goto(`${url}/settings`);
  await u.click('מחיקת כל הנתונים');
  await u.click('ביטול', true);
  assert.equal((await names(u)).length, 1);
  await u.click('מחיקת כל הנתונים');
  await u.click('מחיקה לצמיתות');
  await u.p.getByLabel('איך קוראים לך?').waitFor();
  await u.p.reload();
  await u.p.getByLabel('איך קוראים לך?').waitFor();
  const left = await u.p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('lessonly'); r.onsuccess = () => { const g = r.result.transaction('tables').objectStore('tables').getAll(); g.onsuccess = () => ok(g.result.join(' ')); }; }));
  assert.ok(!left.includes('נועה') && !left.includes('שיר'), 'nothing is left on the device');
  await u.close('device');
}

/** A backup file brings everything back on another device; a broken one changes nothing. */
export async function moving(b, url) {
  const u = await User.open(b, url, { name: 'moving', phone: true });
  await u.signUp('דנה');
  const id = await u.addStudent('יואב');
  await u.addLesson(id, day(1), 600);
  // The weekly reminder: not in the first week, then until a backup is saved.
  const nudge = () => u.p.getByText('הגיע הזמן לגיבוי');
  await u.reload();
  await u.see('יואב');
  assert.equal(await nudge().count(), 0);
  await u.p.evaluate(() => localStorage.setItem('lessonly-since', String(Date.now() - 8 * 864e5)));
  await u.reload();
  await nudge().waitFor();
  await u.fits('backup reminder');
  await u.click('מחר', true);
  assert.equal(await nudge().count(), 0);
  await u.p.evaluate(() => localStorage.removeItem('lessonly-backup-later'));
  await u.reload();
  const wait = u.p.waitForEvent('download');
  await u.click('שמירת גיבוי');
  const text = readFileSync(await (await wait).path(), 'utf8');
  await nudge().waitFor({ state: 'detached' });
  await u.reload(); await u.see('יואב');
  assert.equal(await nudge().count(), 0);
  // Excel comes out as a real workbook.
  await u.p.goto(`${url}/settings`);
  const wait2 = u.p.waitForEvent('download');
  await u.main().getByRole('link', { name: /ייצוא ל/ }).click();
  const x = await wait2;
  assert.match(x.suggestedFilename(), /\.xlsx$/);
  assert.equal(readFileSync(await x.path()).subarray(0, 2).toString(), 'PK');
  await u.close('moving');

  const v = await User.open(b, url, { name: 'moving2', phone: true });
  await v.p.goto(url);
  const pick = (name, text) => v.p.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
  for (const bad of ['not json', '{"app":"other"}', JSON.stringify({ ...JSON.parse(text), lessons: [{ x: 1 }] })]) {
    await pick('bad.json', bad);
    await v.p.locator('.auth [role=alert], .auth .error').first().waitFor();
    await v.p.waitForTimeout(200);
    assert.equal(await v.get('/api/me'), null, 'a broken file leaves nothing behind');
    await v.p.getByLabel('איך קוראים לך?').fill(' '); await v.p.getByLabel('איך קוראים לך?').fill('');
  }
  await pick('lessonly-backup.json', text);
  await v.main().waitFor();
  assert.equal((await v.get('/api/me')).name, 'דנה');
  assert.deepEqual(await names(v), ['יואב']);
  await v.reload();
  assert.deepEqual(await names(v), ['יואב']);
  await v.close('moving2');
}

/** Saving fails, two windows, and damaged data: always said out loud, never lost. */
export async function trouble(b, url) {
  const u = await User.open(b, url, { name: 'trouble' }), { p } = u;
  await u.signUp('עומר');
  await u.addStudent('ראשונה');
  await p.evaluate(() => { const real = IDBObjectStore.prototype.put; window.mend = () => { IDBObjectStore.prototype.put = real; }; IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await u.nav('תלמידים');
  await u.click('תלמיד חדש');
  await u.fill('שם מלא', 'שנייה');
  await u.press('הוספת התלמיד');
  await u.toast('השמירה לא הצליחה');
  assert.equal(await u.top().getByLabel('שם מלא').inputValue(), 'שנייה', 'the form keeps what was typed');
  assert.deepEqual(await names(u), ['ראשונה'], 'the screen does not show what was not saved');
  await p.evaluate(() => window.mend());
  await u.press('הוספת התלמיד');
  await p.waitForURL(/students\/[0-9a-f-]{36}/);
  assert.deepEqual((await names(u)).sort(), ['ראשונה', 'שנייה'].sort());

  // The phone closed the connection in the background: the next save goes through.
  await p.evaluate(() => { const real = IDBDatabase.prototype.transaction; let n = 0; IDBDatabase.prototype.transaction = function (...a) { if (n++ === 0) throw new DOMException('Connection to Indexed Database server lost', 'UnknownError'); return real.apply(this, a); }; });
  await u.addStudent('שלישית');
  await u.reload();
  assert.equal((await names(u)).length, 3);

  // A second window waits for the first one.
  const q = await u.ctx.newPage();
  await q.goto(url);
  await q.getByText('כבר פתוחה בחלון אחר').waitFor({ timeout: 9000 });
  await p.close();
  await q.getByRole('button', { name: 'ניסיון נוסף' }).click();
  await q.locator('main').waitFor();
  assert.equal((await q.evaluate(() => lessonly('GET', '/api/students'))).length, 3);

  // Damaged data is reported, and not written over.
  const table = (how, v) => q.evaluate(([h, x]) => new Promise((ok) => { const r = indexedDB.open('lessonly'); r.onsuccess = () => { const t = r.result.transaction('tables', 'readwrite').objectStore('tables'); const g = h === 'get' ? t.get('students') : t.put(x, 'students'); g.onsuccess = () => { r.result.close(); ok(g.result); }; }; }), [how, v]);
  const good = await table('get');
  await table('put', good.slice(0, -9));
  await q.reload();
  await q.getByText('הנתונים השמורים לא נפגעו').waitFor({ timeout: 9000 });
  assert.equal(await table('get'), good.slice(0, -9));
  await table('put', good);
  await q.getByRole('button', { name: 'ניסיון נוסף' }).click();
  await q.locator('main').waitFor();
  assert.equal((await q.evaluate(() => lessonly('GET', '/api/students'))).length, 3);
  // The app notes each of these for whoever looks into it; nothing else may turn up.
  u.problems = u.problems.filter((x) => !/saving failed|could not start/.test(x));
  u.p = q; await u.close('trouble');
}

/** On an iPhone, Safari shows how to install; the app itself opens from the home screen. */
export async function install(b, url) {
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  const u = await User.open(b, url, { name: 'install', phone: true, ua }), { p } = u;
  await p.goto(url);
  await u.p.getByRole('heading', { name: 'התקנה באייפון' }).waitFor();
  assert.equal(await p.getByLabel('איך קוראים לך?').count(), 0);
  await u.fits('install guide');
  await p.getByRole('button', { name: /העתקת הקישור/ }).click();
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), app(u));
  await p.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }));
  await p.goto(url);
  await start(u, 'גיל');
  // Things that cannot work there are not offered.
  await p.goto(`${url}/settings`);
  await u.see('מחכות בפעמון');
  for (const t of [/הפעלה במכשיר הזה/, /סיסמה/, /יציאה/]) assert.equal(await u.main().getByText(t).count(), 0, String(t));
  await p.goto(`${url}/reports`);
  await p.locator('h1').first().waitFor();
  assert.equal(await p.getByRole('button', { name: /הדפסה/ }).count(), 0);
  await u.close('install');
}

/** A new version arrives by itself, keeps the data, and does not download the engine again. */
export async function update(b) {
  const dir = mkdtempSync(join(tmpdir(), 'lessonly-app-'));
  cpSync(join(root, 'app'), dir, { recursive: true });
  const site = await startFiles(await freePort(), dir);
  try {
    const u = await User.open(b, site.url, { name: 'update' }), { p } = u;
    // Another app on the same address keeps its own files.
    await p.goto(site.url);
    await p.evaluate(() => caches.open('other-app').then((c) => c.put('x', new Response('x'))));
    await start(u, 'טל');
    await u.addStudent('מיכל');
    await kept(u);
    const edit = (f, a, z) => { const t = readFileSync(join(dir, f), 'utf8'); assert.ok(t.includes(a)); writeFileSync(join(dir, f), t.replace(a, z)); };
    edit('index.html', '<title>', '<title>חדש ');
    edit('sw.js', "VERSION = '", "VERSION = 'next");
    site.asked.length = 0;
    await u.reload();
    await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); while (!r.waiting) await new Promise((k) => setTimeout(k, 50)); });
    assert.ok(!(await p.title()).startsWith('חדש'), 'nothing changes in the middle of work');
    assert.deepEqual(site.asked.filter((x) => x.includes('/assets/')), [], 'unchanged files are not downloaded again');
    await p.goto(site.url);
    await p.waitForFunction(() => document.title.startsWith('חדש'));
    await u.main().waitFor();
    assert.deepEqual(await names(u), ['מיכל']);
    assert.equal((await p.evaluate(() => caches.keys())).filter((k) => k.startsWith('lessonly-app-')).length, 1);
    assert.ok(await p.evaluate(() => caches.has('other-app')));
    // The site is gone: the app does not notice.
    site.up = false;
    await p.goto(site.url);
    await u.main().waitFor();
    assert.deepEqual(await names(u), ['מיכל']);
    await u.close('update');
  } finally { await site.stop(); rmSync(dir, { recursive: true, force: true }); }
}
