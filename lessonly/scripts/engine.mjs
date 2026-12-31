// Prepares the database engine that runs inside the phone: three compressed
// files in engine/. Needed again only after upgrading @electric-sql/pglite.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { PGlite } from '@electric-sql/pglite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'node_modules', '@electric-sql', 'pglite', 'dist');
const out = join(root, 'engine');
mkdirSync(out, { recursive: true });
const save = (name, bytes) => { const z = gzipSync(bytes, { level: 9 }); writeFileSync(join(out, name), z); console.log(name, Math.round(z.length / 1024), 'KB'); };

save('program.bin', readFileSync(join(dist, 'pglite.wasm')));
save('library.bin', readFileSync(join(dist, 'pglite.data')));

// A new, empty database. Creating one takes over a second; opening this copy is
// several times faster. Postgres keeps two more template databases that are never
// opened here, so their files are left out.
const lite = await PGlite.create();
const current = String((await lite.query('select oid from pg_database where datname = current_database()')).rows[0].oid);
const others = (await lite.query('select oid::text as oid from pg_database where datname <> current_database()')).rows.map((r) => r.oid);
const tar = Buffer.from(await (await lite.dumpDataDir('none')).arrayBuffer());
const parts = [];
for (let at = 0; at + 512 <= tar.length;) {
  const name = tar.toString('utf8', at, at + 100).replace(/\0.*$/s, '');
  if (!name) break;
  const size = parseInt(tar.toString('utf8', at + 124, at + 136).replace(/\0.*$/s, '').trim() || '0', 8);
  const end = at + 512 + Math.ceil(size / 512) * 512;
  const skip = size > 0 && others.some((oid) => new RegExp(`(^|/)base/${oid}/`).test(name));
  if (!skip) parts.push(tar.subarray(at, end));
  at = end;
}
save('empty.bin', Buffer.concat([...parts, Buffer.alloc(1024)]));
console.log('database', current, 'kept; left out', others.join(', '));
process.exit(0);
