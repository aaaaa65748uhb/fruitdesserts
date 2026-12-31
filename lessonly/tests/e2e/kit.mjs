// Shared tools for the browser tests: starts the real server, opens the app and
// presses buttons the way a person does.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer as createHttp } from 'node:http';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const out = join(root, 'tests', 'e2e', 'out');
mkdirSync(out, { recursive: true });

export async function browser() {
  let pw;
  try { pw = createRequire(import.meta.url)('playwright'); }
  catch { throw new Error('Playwright is missing. Run: npm install --no-save playwright && npx playwright install chromium'); }
  return pw.chromium.launch();
}

export const freePort = () => new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

/** Runs `npm start` exactly as a user would, on its own folder. */
export async function startServer(dir, port) {
  const p = spawn(process.execPath, ['server/index.ts'], { cwd: root, env: { ...process.env, DATA_DIR: dir, PORT: String(port), DATABASE_URL: '', HOST: '127.0.0.1' } });
  let log = '';
  p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; });
  for (let i = 0; ; i++) {
    if (p.exitCode !== null || i > 150) throw new Error(`The server did not start:\n${log}`);
    if (await fetch(`http://localhost:${port}/api/health`).then((r) => r.ok).catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  return { url: `http://localhost:${port}`, log: () => log, stop: () => new Promise((r) => { p.once('exit', r); p.kill('SIGTERM'); }) };
}

/** The phone edition is only files, in a folder of a site it shares with others. */
export async function startFiles(port, dir = join(root, 'app')) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const base = '/site/lessonly/app/', asked = [];
  const site = { dir, up: true, asked, url: `http://localhost:${port}${base}#`, stop: () => new Promise((r) => { s.close(r); s.closeAllConnections(); }) };
  const s = createHttp(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    asked.push(`${req.method} ${path}`);
    if (!site.up) return req.socket.destroy();
    if (!path.startsWith(base) || path.includes('..')) return res.writeHead(404).end();
    const file = path.slice(base.length) || 'index.html';
    const body = await readFile(join(site.dir, file)).catch(() => null);
    if (!body) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
  });
  await new Promise((r) => s.listen(port, '127.0.0.1', r));
  return site;
}

// The tests always run at midday: a time zone is chosen where it is 12-something now.
const h = new Date().getUTCHours();
const shift = 12 - h; // hours to add to UTC, -11..12
export const zone = shift === 0 ? 'Etc/GMT' : `Etc/GMT${shift > 0 ? '-' : '+'}${Math.abs(shift)}`;
export const day = (n = 0) => new Date(Date.now() + shift * 36e5 + n * 864e5).toISOString().slice(0, 10);
export const short = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d}.${m}.${y}`; };

export class User {
  static all = new Map();
  problems = [];
  static async open(b, url, { name = '', phone = false, dark = false, ua } = {}) {
    const u = new User();
    User.all.set(name, u);
    u.base = url;
    u.ctx = await b.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 900 }, hasTouch: phone, isMobile: phone,
      ...(ua ? { userAgent: ua } : {}), colorScheme: dark ? 'dark' : 'light', locale: 'he-IL', timezoneId: zone, permissions: ['clipboard-read', 'clipboard-write'],
    });
    u.p = await u.ctx.newPage();
    u.p.setDefaultTimeout(7000);
    // In the phone edition a new address inside the app does not load the page again, as it does with a server.
    if (u.local) { const go = u.p.goto.bind(u.p); u.p.goto = async (to) => { await go('about:blank'); return go(to); }; }
    u.p.on('pageerror', (e) => u.problems.push(`script error: ${e.message}`));
    u.p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/status of (401|409|400|403|404)/.test(m.text()) && !(u.offline && /ERR_|Failed to fetch/.test(m.text()))) u.problems.push(`console: ${m.text()}`); });
    u.p.on('response', (r) => { if (r.status() >= 500 || r.status() === 429) u.problems.push(`${r.status()} ${r.url()}`); });
    return u;
  }
  /** The phone edition has no server and no account. */
  get local() { return this.base.endsWith('#'); }
  async signUp(name, email, password = 'long-enough-1') {
    await this.p.goto(this.base);
    if (this.local) {
      await this.p.getByLabel('איך קוראים לך?').fill(name);
      await this.p.getByRole('button', { name: 'מתחילים' }).click();
      return this.main().waitFor();
    }
    await this.p.getByLabel(/^שם/).fill(name);
    await this.p.getByLabel('אימייל').fill(email);
    await this.p.getByLabel('סיסמה').fill(password);
    await this.p.getByRole('button', { name: 'פתיחת חשבון' }).click();
    const code = await this.top().locator('output.code').innerText();
    await this.press('שמרתי את הקוד');
    await this.noSheet();
    return code;
  }
  /** The dialog in front. */
  top() { return this.p.locator('.layer[data-open]:not([data-under]) .sheet'); }
  async sheet(title) { await this.top().getByRole('heading', { name: title }).first().waitFor(); return this.top(); }
  async noSheet() { await this.p.locator('.layer').first().waitFor({ state: 'detached' }); }
  /** Presses a button of the dialog in front. */
  press(name, exact = false) { return this.top().getByRole('button', { name, exact }).first().click(); }
  choose(group, option) { return this.top().getByRole('group', { name: group, exact: true }).getByRole('button', { name: option }).first().click(); }
  fill(label, value) { return this.top().getByLabel(label, { exact: false }).first().fill(value); }
  main() { return this.p.locator('#main'); }
  click(name, exact = false) { return this.main().getByRole('button', { name, exact }).first().click(); }
  nav(name) { return this.p.locator('.side nav').getByRole('link', { name, exact: true }).click(); }
  toast(text) { return this.p.locator('.toasts').getByText(text).first().waitFor(); }
  see(text, scope = this.main()) { return scope.getByText(text).first().waitFor(); }
  async gone(text, scope = this.main()) { await scope.getByText(text).first().waitFor({ state: 'detached' }); }
  /** Reads straight from the server, to compare it with the screen. */
  get(path) { return this.local ? this.p.evaluate((x) => lessonly('GET', x), path) : this.p.evaluate((x) => fetch(x, { headers: { 'x-lessonly': '1' } }).then((r) => r.json()), path); }
  send(method, path, body) { return this.local ? this.p.evaluate(([m, x, b]) => lessonly(m, x, b).catch((e) => e.data), [method, path, body]) : this.p.evaluate(([m, x, b]) => fetch(x, { method: m, headers: { 'x-lessonly': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json()), [method, path, body]); }
  /** Where in the app we are. */
  path() { const x = new URL(this.p.url()); return this.local ? x.hash.slice(1) || '/' : x.pathname + x.search; }
  async reload() { await this.p.reload(); await this.main().waitFor(); }
  async pickStudent(name) { await this.top().getByRole('combobox').first().fill(name); await this.top().getByRole('option', { name }).first().click(); }
  async addStudent(name, extra = {}) { return (await this.send('POST', '/api/students', { name, phone: '050-1234567', subject: 'מתמטיקה', price: 15000, ...extra })).id; }
  async addLesson(student_id, date, start_min, extra = {}) { return (await this.send('POST', '/api/lessons', { student_id, date, start_min, duration: 60, price: 15000, force: true, ...extra })).id; }
  async fits(where) {
    const over = await this.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, `${where}: the page is ${over}px wider than the screen`);
  }
  async close(name) {
    assert.deepEqual(this.problems, [], `${name}: the browser reported problems`);
    await this.ctx.close();
  }
}
