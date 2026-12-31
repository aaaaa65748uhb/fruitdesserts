import { mkdirSync } from 'node:fs';
import { MIGRATIONS } from './migrations.ts';

export interface Q {
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface DB extends Q {
  tx<T>(fn: (q: Q) => Promise<T>): Promise<T>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
  kind: 'postgres' | 'embedded';
}

const DATE_OID = 1082;

/** DATABASE_URL -> a Postgres server. Otherwise an embedded Postgres that keeps
 *  its files in `dir` (or in memory when dir is null, for tests). */
export async function openDb(opts: { url?: string; dir?: string | null }): Promise<DB> {
  const db = opts.url ? await openPostgres(opts.url) : await openEmbedded(opts.dir ?? null);
  await migrate(db);
  return db;
}

async function openPostgres(url: string): Promise<DB> {
  const { default: pg } = await import('pg');
  pg.types.setTypeParser(DATE_OID, (v: string) => v);
  const pool = new pg.Pool({ connectionString: url, max: 8, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 15_000 });
  // An idle connection dropped by the provider must not take the server down.
  pool.on('error', (e: Error) => console.error('Postgres connection dropped:', e.message));
  return {
    kind: 'postgres',
    query: async (sql, params) => (await pool.query(sql, params as any[])).rows as any,
    exec: async (sql) => { await pool.query(sql); },
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query('begin');
        const out = await fn({ query: async (sql, params) => (await c.query(sql, params as any[])).rows as any });
        await c.query('commit');
        return out;
      } catch (e) {
        await c.query('rollback').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
}

async function openEmbedded(dir: string | null): Promise<DB> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir) mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create({ dataDir: dir ?? undefined, parsers: { [DATE_OID]: (v: string) => v } });
  return {
    kind: 'embedded',
    query: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
    exec: async (sql) => { await lite.exec(sql); },
    tx: (fn) => lite.transaction((t) => fn({ query: async (sql, params) => (await t.query(sql, params as any[])).rows as any })) as any,
    close: () => lite.close(),
  };
}

async function migrate(db: DB) {
  await db.exec('create table if not exists schema_version (version int primary key, applied_at timestamptz not null default now())');
  for (let v = 1; v <= MIGRATIONS.length; v++) {
    const done = await db.query('select 1 from schema_version where version = $1', [v]);
    if (done.length) continue;
    // The version row goes in with the change itself: both happen, or neither.
    await db.exec(`begin; ${MIGRATIONS[v - 1]}; insert into schema_version (version) values (${v}); commit;`);
  }
}
