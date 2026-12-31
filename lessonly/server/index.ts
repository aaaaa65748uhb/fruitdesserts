import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';
import { openDb } from './db.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));

const inCloud = !!(env.RENDER || env.K_SERVICE || env.RAILWAY_ENVIRONMENT || env.FLY_APP_NAME || env.DYNO || env.HOST);
const port = Number(env.PORT ?? 4600);
// On a personal computer only that computer can connect; hosts and Docker set HOST or are detected.
const host = env.HOST ?? (inCloud ? '0.0.0.0' : '127.0.0.1');
const url = `http://localhost:${port}`;

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function openBrowser() {
  if (!process.argv.includes('--open')) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd as string, args as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

// Started twice (say, a second double-click)? Show the one that is running: two
// processes must never open the same embedded database folder.
const running = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(1500) }).then((r) => r.json()).catch(() => null) as { app?: string } | null;
if (running?.app === 'lessonly') {
  console.log(`Lessonly כבר פועלת: ${url}`);
  openBrowser();
  process.exit(0);
}

if (!env.DATABASE_URL && inCloud && !env.DATA_DIR) {
  // The disk of a cloud service is usually wiped on every restart. Refusing to
  // start is better than losing a teacher's records a day later.
  fail('חסר DATABASE_URL. בשרת ענן חובה לחבר מסד נתונים Postgres, אחרת הנתונים יימחקו בכל הפעלה מחדש.\nDATABASE_URL is missing: connect a Postgres database (or set DATA_DIR to a persistent disk).');
}

const web = join(root, 'dist');
if (!existsSync(join(web, 'index.html'))) fail('הממשק עוד לא נבנה. צריך להריץ קודם: npm run build');

const db = await openDb({ url: env.DATABASE_URL, dir: resolve(root, env.DATA_DIR ?? 'data', 'db') })
  .catch((e) => fail(`לא הצלחתי לפתוח את מסד הנתונים: ${e.message}`));
const app = await buildApp({ db, web, logger: true, scheduler: true, signup: env.SIGNUP !== 'closed', proxies: Number(env.PROXIES ?? (inCloud ? 1 : 0)) });

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, async () => {
    if (closing) return;
    closing = true;
    setTimeout(() => process.exit(1), 8000).unref();
    await app.http.close();
    await db.close();
    process.exit(0);
  });
}

await app.http.listen({ port, host }).catch((e) => fail(e.code === 'EADDRINUSE' ? `הפורט ${port} תפוס על ידי תוכנה אחרת. אפשר לבחור אחר: PORT=4700` : e.message));
console.log(`\n  Lessonly פועלת  →  ${url}\n  נתונים: ${db.kind === 'postgres' ? 'Postgres' : resolve(root, env.DATA_DIR ?? 'data', 'db')}\n  לעצירה: Ctrl+C\n`);
openBrowser();
