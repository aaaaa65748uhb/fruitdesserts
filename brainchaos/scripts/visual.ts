/**
 * Visual/E2E test: a real mobile browser plays through the UI with 4 bot friends.
 * Takes a screenshot of every new screen. Usage: tsx scripts/visual.ts <outDir>
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
// Playwright is optional (not a project dependency): typed loosely on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Page = any;
const { chromium, devices } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
import { startBot, type SimpleBot } from './bots';

const PORT = 4010;
const URL = `http://localhost:${PORT}`;
const OUT = process.argv[2] || 'shots';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const server = spawn(process.execPath, ['dist/server.js'], { env: { ...process.env, PORT: String(PORT), TIME_SCALE: process.env.TS || '0.35' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((r) => server.stdout!.on('data', (d) => String(d).includes('BrainChaos') && r()));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'he-IL' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e: unknown) => errors.push(String(e)));
  page.on('console', (m: any) => m.type() === 'error' && errors.push(m.text()));
  let n = 0;
  const seen = new Set<string>();
  const shot = async (name: string) => {
    await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage: true });
  };

  await page.goto(URL);
  await sleep(1500);
  await shot('home');
  await page.fill('input[placeholder="למשל: מלך הבמבה"]', 'גיא');
  await page.click('text=אקססוריז');
  await sleep(300);
  await shot('home-avatar');
  await page.click('text=יצירת חדר חדש');
  await sleep(1500);
  const code = (await page.locator('.tracking-\\[0\\.25em\\]').first().innerText()).trim();
  console.log('room', code);

  const bots: SimpleBot[] = ['נועה', 'איתי', 'מאיה', 'עומר'].map((nm, i) =>
    startBot(URL, nm, { color: (i * 3 + 1) % 12, shape: i % 6, eyes: (i * 2 + 1) % 8, mouth: (i * 3) % 8, accessory: (i * 2 + 1) % 10 }),
  );
  await sleep(500);
  for (const b of bots) await (b as any).join(code);
  await sleep(2500);
  await page.click('text=מהיר');
  await sleep(800);
  await shot('lobby');
  await page.click('text=מתחילים את הטורניר');
  await sleep(1200);

  const t0 = Date.now();
  while (Date.now() - t0 < 12 * 60_000) {
    const st = bots[0].state;
    if (!st) break;
    const v = st.round?.view;
    const key = st.stage === 'round' ? `${st.round?.mode}-${v?.phase}${v && 'step' in v && v.step > 0 ? '' : ''}` : `${st.stage}`;
    const fullKey = st.stage === 'round' ? `${st.roundIndex}-${key}` : `${st.stage}-${st.roundIndex}`;
    if (!seen.has(fullKey)) {
      seen.add(fullKey);
      await sleep(st.stage === 'final' ? 6000 : 1600);
      await shot(key);
      if (st.stage === 'final') break;
      await playBrowser(page);
      await sleep(900);
      if (st.stage === 'round') await shot(key + '-after');
    } else await playBrowser(page);
    await sleep(500);
  }
  console.log('JS errors:', errors.length ? errors : 'none');
  await browser.close();
  bots.forEach((b) => b.s.disconnect());
  server.kill();
  process.exit(0);
}

/** Generic UI driver: fill text boxes, pick options and press visible primary buttons */
async function playBrowser(page: Page) {
  const tryClick = async (sel: string) => {
    const l = page.locator(sel).first();
    if ((await l.count()) && (await l.isVisible()) && (await l.isEnabled())) {
      await l.click({ timeout: 1000 }).catch(() => {});
      await sleep(250);
      return true;
    }
    return false;
  };
  const ta = page.locator('main textarea, main input[placeholder="תשובה קצרה…"], main input[placeholder="המציאו תשובה שקרית אמינה…"]').first();
  if ((await ta.count()) && (await ta.isVisible())) {
    await ta.fill('הטלפון של סבתא שלי, ברור!');
    await tryClick('button:has-text("שליחה 🚀")');
    return;
  }
  const chat = page.locator('input[placeholder="כתבו משהו משכנע…"]');
  if ((await chat.count()) && Math.random() < 0.3) {
    await chat.fill('אני בכלל לא חשוד 😇');
    await tryClick('button:has-text("שלח")');
  }
  if (await tryClick('button:has-text("סיימתי לדבר")')) return;
  if (await tryClick('button:has-text("הבנתי, יאללה")')) return;
  if (await tryClick('button:has-text("המשך ⏭")')) return;
  if (await tryClick('button:has-text("לסיבוב הבא")')) return;
  if (await tryClick('button:has-text("לטקס הניצחון")')) return;
  // mind control vote: option + suspect + lock
  if (await page.locator('button:has-text("נעילת הצבעה")').count()) {
    await tryClick('main button.text-start >> nth=0');
    await tryClick('main .grid-cols-3 button >> nth=0');
    await tryClick('button:has-text("נעילת הצבעה")');
    return;
  }
  // predict per-target chips
  const chips = page.locator('main .glass .flex-wrap button:enabled');
  if (await chips.count()) {
    await chips.first().click().catch(() => {});
    return;
  }
  // wrong-question / defend vote: select then confirm
  if (await tryClick('main button:has-text("המתחזה! 🎯")')) return;
  const wqCards = page.locator('main button.flex.items-center.gap-3:enabled');
  if (await wqCards.count()) {
    await wqCards.first().click().catch(() => {});
    await tryClick('main button:has-text("המתחזה! 🎯")');
    return;
  }
  const defendCards = page.locator('main button.rounded-3xl:enabled');
  if (await defendCards.count()) {
    await defendCards.first().click().catch(() => {});
    await tryClick('button:has-text("הצבעה לטיעון הזה")');
    return;
  }
  // who-wrote guess / generic player picker
  if (await tryClick('main .grid-cols-3 button:enabled')) return;
  // single-option modes (predict pick, fake genius choose)
  await tryClick('main button.text-start:enabled');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
