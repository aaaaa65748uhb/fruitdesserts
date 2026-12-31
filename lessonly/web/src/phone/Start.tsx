import { Copy, Share, SquarePlus, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, client } from '../api.ts';
import { Logo } from '../App.tsx';
import { keepFile, lastBackup } from '../files.tsx';
import { toast } from '../toast.tsx';
import { Button, Field, Input } from '../ui.tsx';

/** The first screen: one question, and the diary is open. */
export function Welcome() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;

  const begin = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      // Asks the device not to clear the data when space runs low.
      void navigator.storage?.persist?.();
      if (!lastBackup.get()) localStorage.setItem('lessonly-since', String(Date.now()));
      await client.invalidateQueries();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'זה לא קובץ גיבוי של Lessonly.'); }
    setBusy(false);
  };
  const restore = (f: File | undefined) => f && begin(async () => {
    const data = JSON.parse(await f.text());
    if (data?.app !== 'lessonly') throw new Error('not a backup');
    await api('POST', '/api/start', { name: data.name || name.trim() || 'מורה', timezone });
    // A broken file must not leave an empty diary behind.
    try { await api('POST', '/api/restore', data); } catch (e) { await api('POST', '/api/erase', {}); throw e; }
    toast('היומן שוחזר מהגיבוי');
  });

  return (
    <div className="auth">
      <form className="auth-card" noValidate onSubmit={(e) => { e.preventDefault(); void begin(() => api('POST', '/api/start', { name, timezone })); }}>
        <Logo />
        <h1>היומן שלך, מסודר</h1>
        <p>שיעורים, תלמידים, שיעורי בית ותשלומים במקום אחד. הכול נשמר רק במכשיר הזה.</p>
        <Field label="איך קוראים לך?" hint="יופיע בחתימה על הודעות לתלמידים" error={error}><Input value={name} onChange={(e) => { setError(null); setName(e.target.value); }} autoComplete="name" maxLength={120} /></Field>
        <Button kind="primary" type="submit" busy={busy}>מתחילים</Button>
        <div className="auth-links"><button type="button" onClick={() => file.current!.click()}><Upload size={16} />יש לי קובץ גיבוי</button></div>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="קובץ גיבוי" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
      </form>
    </div>
  );
}

/** In Safari on an iPhone, before the app is on the home screen. */
export function InstallGuide() {
  return (
    <div className="auth"><div className="auth-card">
      <Logo />
      <h1>התקנה באייפון</h1>
      <p>פעם אחת, פחות מדקה. בלי חנות ובלי הרשמה.</p>
      <ol className="steps">
        <li><Share size={22} /><span><b>לוחצים על כפתור השיתוף</b><small>ריבוע עם חץ למעלה, בתחתית Safari. אם הוא לא מופיע, לוחצים קודם על שלוש הנקודות.</small></span></li>
        <li><SquarePlus size={22} /><span><b>בוחרים "הוספה למסך הבית"</b><small>אם לא רואים, גוללים את התפריט למטה.</small></span></li>
        <li><img src="./icon-180.png" width="22" height="22" alt="" /><span><b>לוחצים "הוספה" ופותחים את Lessonly</b><small>אם מופיע שם מתג, משאירים אותו דולק. הסמל מחכה במסך הבית, כמו כל אפליקציה.</small></span></li>
      </ol>
      <div className="auth-links"><button type="button" onClick={() => navigator.clipboard.writeText(location.href.split('#')[0]!).then(() => toast('הקישור הועתק. עכשיו מדביקים אותו ב־Safari'), () => toast('ההעתקה נחסמה', { bad: true }))}><Copy size={16} />נפתח מתוך אפליקציה אחרת? העתקת הקישור ל־Safari</button></div>
    </div></div>
  );
}

const WEEK = 7 * 864e5;

/** Everything is on one device, so once a week the main screen offers to keep a copy elsewhere. */
export function BackupReminder() {
  const read = () => {
    const from = lastBackup.get() || Number(localStorage.getItem('lessonly-since') ?? Date.now());
    return Date.now() - from > WEEK && Date.now() > Number(localStorage.getItem('lessonly-backup-later') ?? 0);
  };
  const [due, setDue] = useState(read);
  useEffect(() => {
    const again = () => setDue(read());
    addEventListener('lessonly-backup', again);
    return () => removeEventListener('lessonly-backup', again);
  }, []);
  if (!due) return null;
  return (
    <div className="notice backup">
      <span><b>הגיע הזמן לגיבוי</b> {lastBackup.get() ? 'עבר יותר משבוע מהגיבוי האחרון.' : 'היומן נשמר רק במכשיר הזה.'} קובץ ב־iCloud, במייל או בוואטסאפ ישמור עליו.</span>
      <div className="actions">
        <Button small kind="primary" onClick={() => void keepFile('/api/backup')}>שמירת גיבוי</Button>
        <Button small kind="ghost" onClick={() => { localStorage.setItem('lessonly-backup-later', String(Date.now() + 864e5)); setDue(false); }}>מחר</Button>
      </div>
    </div>
  );
}
