// The saved copy on the device: one text per table, in the browser's own
// database (IndexedDB). A save replaces all changed tables together or none.
const NAME = 'lessonly', STORE = 'tables';
let conn: Promise<IDBDatabase> | null = null;

const open = () => (conn ??= new Promise<IDBDatabase>((ok, bad) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => {
    r.result.onclose = () => { conn = null; };
    ok(r.result);
  };
  r.onerror = () => bad(r.error);
  r.onblocked = () => bad(new Error('blocked'));
}).catch((e) => { conn = null; throw e; }));

/** iPhones sometimes drop the connection while the app is in the background, so
 *  a failure is tried once more on a new one. */
async function use<T>(work: (db: IDBDatabase) => Promise<T>): Promise<T> {
  try { return await work(await open()); }
  catch {
    void conn?.then((db) => db.close()).catch(() => {});
    conn = null;
    return work(await open());
  }
}

export const readAll = () => use((db) => new Promise<Map<string, string>>((ok, bad) => {
  const tx = db.transaction(STORE, 'readonly'), s = tx.objectStore(STORE);
  const keys = s.getAllKeys(), values = s.getAll();
  tx.oncomplete = () => ok(new Map(keys.result.map((k, i) => [String(k), values.result[i] as string])));
  tx.onabort = tx.onerror = () => bad(tx.error);
}));

export const write = (changed: Map<string, string>) => use((db) => new Promise<void>((ok, bad) => {
  const tx = db.transaction(STORE, 'readwrite', { durability: 'strict' }), s = tx.objectStore(STORE);
  for (const [k, v] of changed) s.put(v, k);
  tx.oncomplete = () => ok();
  tx.onabort = tx.onerror = () => bad(tx.error);
}));
