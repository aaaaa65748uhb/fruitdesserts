import { BellRing, DatabaseBackup, Download, FileSpreadsheet, KeyRound, LogOut, RotateCcw, Upload } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { count, parseMoney } from '../../../shared/text.ts';
import { fmtDate, fmtMin, nowIn } from '../../../shared/time.ts';
import type { Settings, Snapshot } from '../../../shared/types.ts';
import { api, client, useApi, useMe, useSave } from '../api.ts';
import { useSignOut } from '../App.tsx';
import { PHONE } from '../edition.ts';
import { FileLink } from '../files.tsx';
import { disablePush, enablePush, type PushState, pushState } from '../push.ts';
import { useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Area, Button, Choice, Field, getTheme, Input, MoneyInput, moneyText, Select, setTheme, type Theme, TimeInput } from '../ui.tsx';

const Block = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => (
  <section className="card setting"><header><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></header><div className="setting-body">{children}</div></section>
);

export default function SettingsPage() {
  return (
    <div className="settings">
      <div className="page-head"><h1>הגדרות</h1></div>
      <Profile /><Reminders /><Look /><Data />{PHONE ? <Erase /> : <Security />}
    </div>
  );
}

function Profile() {
  const me = useMe();
  const [save, busy] = useSave();
  const [name, setName] = useState(me.name);
  const [price, setPrice] = useState(moneyText(me.settings.default_price));
  const [duration, setDuration] = useState(String(me.settings.default_duration));
  const [details, setDetails] = useState(me.settings.payment_details);
  const amount = parseMoney(price);
  const dirty = name !== me.name || amount !== me.settings.default_price || Number(duration) !== me.settings.default_duration || details !== me.settings.payment_details;
  return (
    <Block title="פרטים וברירות מחדל" sub="המחיר והמשך מוצעים לתלמידים חדשים. לכל תלמיד אפשר לקבוע אחרים.">
      <form noValidate onSubmit={async (e) => {
        e.preventDefault();
        if (amount === null) return toast('המחיר לא תקין', { bad: true });
        if (await save('PATCH', '/api/me', { name, settings: { default_price: amount, default_duration: Number(duration), payment_details: details } })) toast('ההגדרות נשמרו');
      }}>
        <Field label="שם" hint="מופיע בחתימה על הודעות לתלמידים"><Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
        <div className="row"><Field label="מחיר לשיעור" half><MoneyInput value={price} onText={setPrice} /></Field><Field label="משך בדקות" half><Input type="number" inputMode="numeric" min={5} max={720} value={duration} onChange={(e) => setDuration(e.target.value)} /></Field></div>
        <Field label="איך משלמים לך?" hint="יתווסף להודעת תזכורת לתשלום. למשל: Bit או PayBox למספר 050-0000000"><Area value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} /></Field>
        <Button kind="primary" type="submit" busy={busy} disabled={!dirty}>שמירה</Button>
      </form>
    </Block>
  );
}

const PUSH_TEXT: Record<Exclude<PushState, 'on' | 'off'>, string> = {
  blocked: 'ההתראות חסומות בדפדפן. אפשר לאשר אותן בהגדרות האתר (סמל המנעול ליד הכתובת).',
  install: 'באייפון ובאייפד צריך קודם להוסיף את Lessonly למסך הבית (שיתוף ← הוספה למסך הבית), ולפתוח אותה משם.',
  insecure: 'התראות למכשיר פועלות רק בכתובת מאובטחת (https).',
  none: 'הדפדפן הזה לא תומך בהתראות. התזכורות יופיעו בתוך האפליקציה, בפעמון.',
};

function Reminders() {
  const me = useMe();
  const s = me.settings;
  const [save] = useSave();
  const [push, setPush] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!PHONE) void pushState().then(setPush); }, []);
  const set = (p: Partial<Settings>) => void save('PATCH', '/api/me', { settings: p });
  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) { await enablePush(me.vapid_public_key); toast('התראות למכשיר הזה הופעלו'); } else await disablePush();
    } catch (e: any) { toast(e.message || 'לא הצלחנו להפעיל התראות במכשיר הזה', { bad: true }); }
    setPush(await pushState());
    setBusy(false);
  };
  const test = async () => {
    try { const r = await api('POST', '/api/push/test', {}); toast(r.sent ? 'נשלחה התראת ניסיון' : 'השליחה לא הצליחה. אפשר לכבות את ההתראות ולהפעיל שוב.', { bad: !r.sent }); }
    catch (e: any) { toast(e.message, { bad: true }); }
  };
  return (
    <Block title="תזכורות" sub={PHONE ? 'מחכות בפעמון כשפותחים את Lessonly. כשהיא סגורה, המכשיר לא מקבל התראות. לתלמידים שולחים תזכורת בלחיצה, דרך וואטסאפ.' : 'מגיעות אליך, לפעמון שבאפליקציה ולמכשירים שהופעלו. לתלמידים שולחים תזכורת בלחיצה, דרך וואטסאפ.'}>
      {!PHONE && <div className="push">
        <BellRing size={20} />
        <span>{push === 'on' ? 'התראות פועלות במכשיר הזה.' : push === 'off' ? 'התראות גם כשהאפליקציה סגורה.' : push ? PUSH_TEXT[push] : 'בודק…'}</span>
        {push === 'off' && <Button small kind="primary" busy={busy} onClick={() => toggle(true)}>הפעלה</Button>}
        {push === 'on' && <><Button small onClick={test}>ניסיון</Button><Button small kind="ghost" busy={busy} onClick={() => toggle(false)}>כיבוי</Button></>}
      </div>}
      <Field label="לפני שיעור"><Select label="לפני שיעור" value={String(s.lesson_reminder_min ?? '')} onChange={(v) => set({ lesson_reminder_min: v ? Number(v) : null })} options={[{ value: '', label: 'בלי תזכורת' }, ...[...new Set([10, 15, 30, 60, 120, 1440, ...(s.lesson_reminder_min ? [s.lesson_reminder_min] : [])])].sort((a, b) => a - b).map((m) => ({ value: String(m), label: m === 1440 ? 'יום לפני' : m === 60 ? 'שעה לפני' : m === 120 ? 'שעתיים לפני' : `${m} דקות לפני` }))]} /></Field>
      <Field label="תשלום שלא התקבל"><Select label="תשלום שלא התקבל" value={s.payment_reminder_days === null ? '' : String(s.payment_reminder_days)} onChange={(v) => set({ payment_reminder_days: v === '' ? null : Number(v) })} options={[{ value: '', label: 'בלי תזכורת' }, ...[...new Set([0, 1, 3, 7, 14, 30, ...(s.payment_reminder_days !== null ? [s.payment_reminder_days] : [])])].sort((a, b) => a - b).map((d) => ({ value: String(d), label: d === 0 ? 'ביום השיעור' : d === 1 ? 'יום אחרי השיעור' : `${d} ימים אחרי השיעור` }))]} /></Field>
      <Field label="שיעורי בית שלא הוגשו"><Select label="שיעורי בית שלא הוגשו" value={s.homework_reminder ? '1' : ''} onChange={(v) => set({ homework_reminder: !!v })} options={[{ value: '1', label: 'יום אחרי תאריך ההגשה' }, { value: '', label: 'בלי תזכורת' }]} /></Field>
      <Field label="שעת התזכורות היומיות" hint="לתשלומים ולשיעורי בית"><TimeInput key={s.daily_reminder_min} value={s.daily_reminder_min} onMin={(m) => set({ daily_reminder_min: m })} /></Field>
    </Block>
  );
}

function Look() {
  const [theme, set] = useState<Theme>(getTheme());
  return <Block title="מראה"><Choice label="מראה" value={theme} onChange={(t) => { set(t); setTheme(t); }} options={[{ value: 'auto', label: 'לפי המכשיר' }, { value: 'light', label: 'בהיר' }, { value: 'dark', label: 'כהה' }]} /></Block>;
}

const summary = (c: Record<string, number>) => `${count(c.students ?? 0, 'תלמיד אחד', 'תלמידים')}, ${count(c.lessons ?? 0, 'שיעור אחד', 'שיעורים')}, ${count(c.payments ?? 0, 'תשלום אחד', 'תשלומים')}`;

function Data() {
  const me = useMe();
  const [save, busy] = useSave();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; data?: any; id?: string; text: string } | null>(null);
  const { data: copies = [] } = useApi<Snapshot[]>('/api/snapshots');
  const when = (iso: string) => { const t = nowIn(me.timezone, new Date(iso)); return `${fmtDate(t.date)}, ${fmtMin(t.min)}`; };
  const read = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.app !== 'lessonly' || !Array.isArray(data.students)) throw 0;
      setPending({ name: f.name, data, text: `${summary({ students: data.students.length, lessons: data.lessons?.length, payments: data.payments?.length })}, מ־${when(data.created_at)}` });
    } catch { toast('זה לא קובץ גיבוי של Lessonly.', { bad: true }); }
  };
  const restore = async () => {
    const out = pending!.id ? await save('POST', `/api/snapshots/${pending!.id}/restore`) : await save('POST', '/api/restore', pending!.data);
    if (out) { toast(`שוחזרו ${summary(out.counts)}`); setPending(null); void client.invalidateQueries(); }
  };
  return (
    <Block title="גיבוי וייצוא" sub={PHONE ? 'הכול נמצא רק במכשיר הזה. קובץ גיבוי ב־iCloud, במייל או בוואטסאפ שומר עליו אם המכשיר הולך לאיבוד או מוחלף.' : 'הנתונים שייכים לך. אפשר להוריד אותם בכל רגע.'}>
      <div className="actions">
        <FileLink className="btn soft" href="/api/backup"><Download size={18} /><span>{PHONE ? 'שמירת גיבוי' : 'הורדת גיבוי מלא'}</span></FileLink>
        <FileLink className="btn soft" href="/api/export.xlsx"><FileSpreadsheet size={18} /><span>ייצוא ל־Excel</span></FileLink>
        <Button icon={<Upload size={18} />} onClick={() => file.current!.click()}>שחזור מקובץ</Button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="קובץ גיבוי" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {pending && (
        <div className="notice red" role="alert"><b>להחליף את כל הנתונים הנוכחיים?</b><span>{pending.name}: {pending.text}. לפני ההחלפה יישמר כאן עותק של המצב הנוכחי.</span>
          <div className="actions"><Button small kind="danger" busy={busy} onClick={restore}>להחליף ולשחזר</Button><Button small kind="ghost" onClick={() => setPending(null)}>ביטול</Button></div></div>
      )}
      <h3><DatabaseBackup size={17} />עותקים אוטומטיים</h3>
      {copies.length ? <ul className="rows">{copies.map((c) => (
        <li key={c.id}><span className="row-main"><span><b>{when(c.created_at)}</b><small>{c.kind === 'before_restore' ? 'לפני שחזור · ' : ''}{summary(c.counts)}</small></span></span>
          <FileLink className="icon-btn" href={`/api/snapshots/${c.id}`} label={`הורדת העותק מ־${when(c.created_at)}`}><Download size={17} /></FileLink>
          <button className="icon-btn" aria-label={`שחזור העותק מ־${when(c.created_at)}`} onClick={() => setPending({ name: `עותק מ־${when(c.created_at)}`, id: c.id, text: summary(c.counts) })}><RotateCcw size={17} /></button></li>
      ))}</ul> : <p className="calm">העותק הראשון יישמר אחרי הוספת התלמיד הראשון. נשמרים שבעת הימים האחרונים של שימוש.</p>}
      <p className="hint">{PHONE ? 'העותקים האוטומטיים נמצאים במכשיר עצמו ומגינים רק מפני מחיקה בטעות.' : 'העותקים האוטומטיים נמצאים באותו מסד נתונים ומגינים מפני מחיקה בטעות. כדאי להוריד גיבוי מלא למחשב פעם בחודש.'}</p>
    </Block>
  );
}

function Security() {
  const me = useMe();
  const { open } = useSheets();
  const signOut = useSignOut();
  const [save, busy] = useSave();
  const [mode, setMode] = useState<null | 'password' | 'code' | 'delete'>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const pick = (m: typeof mode) => { setMode(m === mode ? null : m); setCurrent(''); setNext(''); };
  const submit = async () => {
    if (mode === 'password' && await save('POST', '/api/me/password', { current, password: next })) { toast('הסיסמה הוחלפה. מכשירים אחרים נותקו.'); pick(null); }
    if (mode === 'code') { const out = await save('POST', '/api/me/recovery-code', { current }); if (out) { pick(null); open({ k: 'recovery', code: out.recovery_code }); } }
    if (mode === 'delete' && await save('POST', '/api/me/delete', { current })) location.replace('/');
  };
  return (
    <Block title="חשבון ואבטחה" sub={me.email}>
      <div className="actions">
        <Button icon={<KeyRound size={18} />} aria-expanded={mode === 'password'} onClick={() => pick('password')}>החלפת סיסמה</Button>
        <Button aria-expanded={mode === 'code'} onClick={() => pick('code')}>קוד שחזור חדש</Button>
        <Button icon={<LogOut size={18} />} onClick={signOut}>יציאה</Button>
        <Button kind="danger" aria-expanded={mode === 'delete'} onClick={() => pick('delete')}>מחיקת החשבון</Button>
      </div>
      {mode && (
        <form className="reveal" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {mode === 'code' && <p>קוד חדש מבטל את הקוד הקודם.</p>}
          {mode === 'delete' && <p className="notice red">החשבון וכל התלמידים, השיעורים והתשלומים יימחקו לצמיתות. כדאי להוריד גיבוי קודם.</p>}
          <input type="email" value={me.email} autoComplete="username" readOnly hidden />
          <Field label="הסיסמה הנוכחית"><Input type="password" dir="ltr" autoFocus autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
          {mode === 'password' && <Field label="סיסמה חדשה" hint="לפחות 8 תווים"><Input type="password" dir="ltr" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>}
          <div className="actions"><Button type="submit" kind={mode === 'delete' ? 'danger' : 'primary'} busy={busy} disabled={!current || (mode === 'password' && next.length < 8)}>{mode === 'password' ? 'החלפה' : mode === 'code' ? 'יצירת קוד' : 'מחיקה לצמיתות'}</Button><Button kind="ghost" onClick={() => pick(null)}>ביטול</Button></div>
        </form>
      )}
    </Block>
  );
}

function Erase() {
  const [save, busy] = useSave();
  const [sure, setSure] = useState(false);
  return (
    <Block title="מחיקת הכול" sub="מוחק מהמכשיר את התלמידים, השיעורים, התשלומים והעותקים האוטומטיים.">
      <div className="actions"><Button kind="danger" aria-expanded={sure} onClick={() => setSure(!sure)}>מחיקת כל הנתונים</Button></div>
      {sure && (
        <div className="notice red" role="alert"><b>למחוק הכול לצמיתות?</b><span>אי אפשר לבטל את זה. כדאי לשמור גיבוי קודם.</span>
          <div className="actions"><Button small kind="danger" busy={busy} onClick={async () => { if (await save('POST', '/api/erase')) { localStorage.removeItem('lessonly-backup-at'); location.replace('./'); } }}>מחיקה לצמיתות</Button><Button small kind="ghost" onClick={() => setSure(false)}>ביטול</Button></div></div>
      )}
    </Block>
  );
}
