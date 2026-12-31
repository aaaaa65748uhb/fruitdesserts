// Renders the PNG icons from web/public/icon.svg. Needs Playwright; run only when the logo changes.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync('web/public/icon.svg', 'utf8');
const browser = await chromium.launch();
for (const [name, size, art] of [['icon-192', 192, svg], ['icon-512', 512, svg],
  ['icon-180', 180, svg.replace('rx="116"', 'rx="0"')],
  ['icon-maskable', 512, svg.replace('viewBox="0 0 512 512"', 'viewBox="-64 -64 640 640"').replace('<rect width="512" height="512" rx="116"', '<rect x="-64" y="-64" width="640" height="640"')]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${art}`);
  await page.screenshot({ path: `web/public/${name}.png`, omitBackground: true });
}
await browser.close();
