// For working on the code: the server restarts and the page refreshes after every change.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const run = (...args) => spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });

if (!existsSync(join(root, 'dist', 'index.html'))) await new Promise((r) => run(vite, 'build').on('exit', r));
const all = [run('--watch', 'server/index.ts'), run(vite)];
const stop = () => { for (const p of all) p.kill(); };
for (const p of all) p.on('exit', stop);
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
