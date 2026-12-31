import { Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError, useApi, useMe } from '../api.ts';
import { Logo } from '../App.tsx';
import { SheetFrame, useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Button, Field, Input } from '../ui.tsx';

type Mode = 'login' | 'register' | 'recover';

export function Auth({ onSignedIn }: { onSignedIn: (recoveryCode: string | null) => void }) {
  const options = useApi<{ signup: boolean }>('/api/auth/options');
  const [mode, setMode] = useState<Mode>(localStorage.getItem('lessonly-known') ? 'login' : 'register');
  const [f, setF] = useState({ name: '', email: '', password: '', code: '' });
  const [error, setError] = useState<{ field?: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const signup = options.data?.signup ?? true;
  const view: Mode = mode === 'register' && !signup ? 'login' : mode;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setError(null); setF((o) => ({ ...o, [k]: e.target.value })); };
  const err = (k: string) => (error?.field === k ? error.text : null);

  const submit = async () => {
    setBusy(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
      const body = view === 'register' ? { name: f.name, email: f.email, password: f.password, timezone } : view === 'login' ? { email: f.email, password: f.password } : { email: f.email, code: f.code, password: f.password };
      const out = await api('POST', `/api/auth/${view}`, body);
      localStorage.setItem('lessonly-known', '1');
      onSignedIn(out.recovery_code ?? null);
    } catch (e) {
      const x = e as ApiError;
      setError({ field: x.data?.field, text: x.message });
      setBusy(false);
    }
  };
  const go = (m: Mode) => { setMode(m); setError(null); };

  return (
    <div className="auth">
      <form className="auth-card" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Logo />
        <h1>{view === 'register' ? 'היומן שלך, מסודר' : view === 'login' ? 'טוב לראות אותך שוב' : 'בחירת סיסמה חדשה'}</h1>
        <p>{view === 'register' ? 'שיעורים, תלמידים, שיעורי בית ותשלומים במקום אחד.' : view === 'login' ? 'כניסה ליומן השיעורים.' : 'צריך את קוד השחזור שהתקבל בהרשמה.'}</p>
        {error && !['name', 'email', 'password'].includes(error.field ?? '') && <div className="notice red" role="alert">{error.text}</div>}
        {view === 'register' && <Field label="שם" hint="יופיע בחתימה על הודעות לתלמידים" error={err('name')}><Input value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} /></Field>}
        <Field label="אימייל" error={err('email')}><Input type="email" dir="ltr" value={f.email} onChange={set('email')} autoComplete="username" /></Field>
        {view === 'recover' && <Field label="קוד שחזור"><Input dir="ltr" value={f.code} onChange={set('code')} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autoComplete="off" /></Field>}
        <Field label={view === 'recover' ? 'סיסמה חדשה' : 'סיסמה'} hint={view !== 'login' ? 'לפחות 8 תווים' : undefined} error={err('password')}><Input type="password" dir="ltr" value={f.password} onChange={set('password')} autoComplete={view === 'login' ? 'current-password' : 'new-password'} /></Field>
        <Button kind="primary" type="submit" busy={busy}>{view === 'register' ? 'פתיחת חשבון' : view === 'login' ? 'כניסה' : 'שמירה וכניסה'}</Button>
        <div className="auth-links">
          {view !== 'login' && <button type="button" onClick={() => go('login')}>יש לי כבר חשבון</button>}
          {view === 'login' && signup && <button type="button" onClick={() => go('register')}>פתיחת חשבון חדש</button>}
          {view === 'login' && <button type="button" onClick={() => go('recover')}>שכחתי סיסמה</button>}
        </div>
      </form>
    </div>
  );
}

export function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function RecoverySheet({ code }: { code: string }) {
  const { close } = useSheets();
  const me = useMe();
  return (
    <SheetFrame title="קוד השחזור שלך" footer={<Button kind="primary" onClick={close}>שמרתי את הקוד</Button>}>
      <p>אם הסיסמה תישכח, זו הדרך היחידה לחזור לחשבון. הקוד מוצג רק עכשיו, ולכן כדאי לשמור אותו במקום בטוח.</p>
      <output className="code" dir="ltr">{code}</output>
      <div className="actions">
        <Button icon={<Copy size={17} />} onClick={() => navigator.clipboard.writeText(code).then(() => toast('הקוד הועתק'), () => toast('הדפדפן חסם את ההעתקה', { bad: true }))}>העתקה</Button>
        <Button icon={<Download size={17} />} onClick={() => saveFile('lessonly-recovery-code.txt', `Lessonly – קוד שחזור\r\n${me.email}\r\n${code}\r\n`)}>שמירה כקובץ</Button>
      </div>
    </SheetFrame>
  );
}
