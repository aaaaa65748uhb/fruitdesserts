// Presses every button of the real app in a real browser.
//   npm run build && npm run test:e2e [name…]
//   npm run build:phone && npm run test:phone [name…]
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as flows from './flows.mjs';
import * as phoneFlows from './phone.mjs';
import { browser, freePort, out, startFiles, startServer, User } from './kit.mjs';

const local = process.argv.includes('--phone');
const only = process.argv.slice(2).filter((x) => x !== '--phone');
const dir = mkdtempSync(join(tmpdir(), 'lessonly-e2e-'));
const port = await freePort(), port2 = await freePort();
// The restart test turns its own copy off and on, so it can run beside the others.
const [server, first, b] = await Promise.all(local ? [startFiles(port), startFiles(port2), browser()] : [startServer(join(dir, 'a'), port), startServer(join(dir, 'b'), port2), browser()]);
let second = first;
let failed = 0;
const run = async (name, f) => {
  const t = Date.now();
  try { await f(); console.log(`ok    ${name}  ${((Date.now() - t) / 1000).toFixed(1)}s`); }
  catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${String(e.stack ?? e).split('\n').filter((l) => !/node_modules|node:internal/.test(l)).slice(0, 9).join('\n      ')}`);
    await User.all.get(name)?.p.screenshot({ path: join(out, `fail-${name}.png`) }).catch(() => {});
  }
};

try {
  // Closing the program and starting it again: same session, same data; and
  // while it is down, a save fails loudly and keeps what was typed.
  const restart = async () => {
    const u = await User.open(b, second.url, { name: 'restart' });
    await u.signUp('נעמה', 'restart@example.com');
    await u.nav('תלמידים');
    await u.click('תלמיד חדש');
    await u.fill('שם מלא', 'יונתן פרץ');
    await u.press('הוספת התלמיד');
    await u.p.waitForURL(/students\/[0-9a-f-]{36}/); await u.noSheet();
    await u.click('עריכה', true);
    await u.fill('הערות', 'נכתב בזמן שהשרת כבוי');
    u.offline = true;
    await second.stop();
    await u.press('שמירת השינויים');
    await u.toast('אין חיבור לשרת');
    assert.equal(await u.top().getByLabel('הערות').inputValue(), 'נכתב בזמן שהשרת כבוי');
    second = await startServer(join(dir, 'b'), port2);
    u.offline = false;
    await u.press('שמירת השינויים');
    await u.toast('הפרטים עודכנו'); await u.noSheet();
    await u.reload();
    await u.see('יונתן פרץ');
    assert.equal((await u.get('/api/students'))[0].notes, 'נכתב בזמן שהשרת כבוי');
    await u.close('restart');
  };
  // Signing in belongs to the server edition; the phone edition has flows of its own.
  const { account, ...shared } = flows;
  const all = local ? [...Object.entries({ ...shared, ...phoneFlows }).map(([n, f]) => [n, () => f(b, server.url)])] : [...Object.entries(flows).map(([n, f]) => [n, () => f(b, server.url)]), ['restart', restart]];
  await Promise.all(all.filter(([n]) => !only.length || only.includes(n)).map(([n, f]) => run(n, f)));
  const log = local ? [] : (server.log() + second.log()).split('\n').filter((l) => /"level":(50|60)/.test(l));
  if (log.length) { failed++; console.log('FAIL  server errors\n', log.slice(0, 3).join('\n')); }
} finally {
  await b.close();
  await Promise.all([server.stop(), second.stop()]);
  rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed. Pictures are in ${out}` : '\nAll browser tests passed.');
process.exit(failed ? 1 : 0);
