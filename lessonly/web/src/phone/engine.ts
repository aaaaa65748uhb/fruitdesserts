import { PGlite } from '@electric-sql/pglite';
import emptyUrl from '../../../engine/empty.bin?url';
import libraryUrl from '../../../engine/library.bin?url';
import programUrl from '../../../engine/program.bin?url';

async function load(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  // Some hosts unpack compressed files on the way.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** Postgres in the memory of the device, empty. See scripts/engine.mjs. */
export async function startEngine() {
  const [program, library, empty] = await Promise.all([load(programUrl), load(libraryUrl), load(emptyUrl)]);
  return PGlite.create({
    pgliteWasmModule: await WebAssembly.compile(program),
    // The program that creates a new database. Not needed, since one is supplied,
    // but the package downloads it anyway unless it is given something in its place.
    initdbWasmModule: new WebAssembly.Module(new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0])),
    fsBundle: new Blob([library]), loadDataDir: new Blob([empty]),
    // Phones give a page little memory. The default set-up is for a server and takes nearly twice as much.
    startParams: [...PGlite.defaultStartParams, '-c', 'shared_buffers=8MB', '-c', 'wal_buffers=256kB'],
    parsers: { 1082: (v: string) => v }, // dates stay text, as on the server
  });
}
