import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const app = resolve(import.meta.dirname, 'app');

/** What the phone edition needs beyond the ordinary build. */
const phone = (): Plugin => ({
  name: 'lessonly-phone',
  transformIndexHtml: () => [
    // Nothing may be loaded from, or sent to, any other address.
    { tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'" } },
    { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' } },
    { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' } },
  ],
  generateBundle(_, bundle) {
    // The engine comes compressed, from engine/. These are the same files as they are in the package.
    for (const name of Object.keys(bundle)) if (/\/(pglite|initdb)[^/]*\.(wasm|data)$/.test(name)) delete bundle[name];
  },
  closeBundle() {
    const m = JSON.parse(readFileSync(join(app, 'manifest.webmanifest'), 'utf8'));
    delete m.shortcuts;
    writeFileSync(join(app, 'manifest.webmanifest'), JSON.stringify(m, null, 2));
    const files = readdirSync(app, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js')
      .map((f) => relative(app, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
    const hash = createHash('sha256');
    for (const f of files) hash.update(f).update(readFileSync(join(app, f)));
    writeFileSync(join(app, 'sw.js'), readFileSync(join(import.meta.dirname, 'web/src/phone/sw.js'), 'utf8')
      .replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files)));
  },
});

export default defineConfig(({ mode }) => ({
  root: 'web',
  base: mode === 'phone' ? './' : '/',
  plugins: [react(), ...(mode === 'phone' ? [phone()] : [])],
  // Nothing inlined: the security policy only allows fonts and scripts from our own address.
  build: { outDir: mode === 'phone' ? app : '../dist', emptyOutDir: true, assetsInlineLimit: 0 },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4600' } },
}));
