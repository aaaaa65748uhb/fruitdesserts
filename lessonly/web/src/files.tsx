import type { ReactNode } from 'react';
import { ApiError } from './api.ts';
import { PHONE } from './edition.ts';
import { toast } from './toast.tsx';

/** When the last full backup left this device. Used by the reminder on the main screen. */
export const lastBackup = {
  get: () => Number(localStorage.getItem('lessonly-backup-at') ?? 0),
  set: () => { localStorage.setItem('lessonly-backup-at', String(Date.now())); dispatchEvent(new Event('lessonly-backup')); },
};

/** On a phone: the share menu, where a file can go to Files, WhatsApp or email.
 *  Elsewhere: an ordinary download. */
async function hand(file: File): Promise<boolean> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e: any) {
      if (e.name === 'AbortError') return false;
      // The menu opens only right after a press; preparing the file took too long.
      if (e.name === 'NotAllowedError') {
        toast('הקובץ מוכן', { action: { label: 'שמירה', run: () => void hand(file).then((ok) => { if (ok && isBackup(file.name)) lastBackup.set(); }) } });
        return false;
      }
    }
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
const isBackup = (name: string) => name.startsWith('lessonly-backup');

/** Phone edition: makes the file on the device and lets the person choose where to keep it. */
export async function keepFile(url: string) {
  if (import.meta.env.MODE !== 'phone') return;
  const { handle } = await import('./phone/local.ts');
  const r = await handle('GET', url);
  if (r.status !== 200) return toast(new ApiError(r.status, r.data).message, { bad: true });
  const name = /filename="([^"]+)"/.exec(r.headers['content-disposition'] ?? '')?.[1] ?? 'lessonly';
  if (await hand(new File([r.data], name, { type: r.headers['content-type']!.split(';')[0]! })) && isBackup(name)) lastBackup.set();
}

export const FileLink = ({ href, className, label, children }: { href: string; className: string; label?: string; children: ReactNode }) => (
  <a className={className} href={href} download aria-label={label} onClick={PHONE ? (e) => { e.preventDefault(); void keepFile(href); } : undefined}>{children}</a>
);
