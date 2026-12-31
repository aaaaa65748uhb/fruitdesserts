import { Bell, BookOpenCheck, CalendarDays, ChartColumn, Ellipsis, House, LogOut, Moon, Plus, Search, Settings, Sun, UserPlus, Users, Wallet, WifiOff } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router';
import type { Me, Notification } from '../../shared/types.ts';
import { client, MeContext, useApi, useMe, useSave } from './api.ts';
import { PHONE } from './edition.ts';
import { DeleteLessonSheet, FinishSheet, LessonFormSheet, LessonSheet, MissedSheet } from './forms/lesson.tsx';
import { DeleteStudentSheet, HomeworkFormSheet, PaymentFormSheet, ShareSheet, StudentFormSheet } from './forms/others.tsx';
import { Auth, RecoverySheet } from './pages/Auth.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { BellSheet, SearchSheet } from './pages/Finder.tsx';
import { Welcome } from './phone/Start.tsx';
import { type Sheet, SheetFrame, SheetProvider, useSheets } from './sheets.tsx';
import { Button, Empty, Failed, getTheme, Loading, setTheme } from './ui.tsx';

const Calendar = lazy(() => import('./pages/Calendar.tsx'));
const Students = lazy(() => import('./pages/Students.tsx'));
const StudentPage = lazy(() => import('./pages/Student.tsx'));
const Homework = lazy(() => import('./pages/Homework.tsx'));
const Payments = lazy(() => import('./pages/Payments.tsx'));
const Reports = lazy(() => import('./pages/Reports.tsx'));
const SettingsPage = lazy(() => import('./pages/Settings.tsx'));

function renderSheet(s: Sheet) {
  switch (s.k) {
    case 'add': return <AddSheet />;
    case 'more': return <MoreSheet />;
    case 'search': return <SearchSheet />;
    case 'bell': return <BellSheet />;
    case 'lesson': return <LessonSheet id={s.id} />;
    case 'lesson-form': return <LessonFormSheet {...s} />;
    case 'finish': return <FinishSheet id={s.id} />;
    case 'missed': return <MissedSheet id={s.id} status={s.status} />;
    case 'delete-lesson': return <DeleteLessonSheet id={s.id} />;
    case 'student-form': return <StudentFormSheet id={s.id} />;
    case 'delete-student': return <DeleteStudentSheet id={s.id} />;
    case 'payment-form': return <PaymentFormSheet {...s} />;
    case 'homework-form': return <HomeworkFormSheet {...s} />;
    case 'share': return <ShareSheet {...s} />;
    case 'recovery': return <RecoverySheet code={s.code} />;
  }
}

export function App() {
  const me = useApi<Me | null>('/api/me');
  // Shown once, right after signing up, and must survive the switch to the main screen.
  const [code, setCode] = useState<string | null>(null);
  if (me.isPending) return <div className="boot"><Logo /></div>;
  if (me.data) {
    return (
      <MeContext.Provider value={me.data}>
        <SheetProvider render={renderSheet}><Shell code={code} onCode={() => setCode(null)} /></SheetProvider>
      </MeContext.Provider>
    );
  }
  if (me.error && me.error.status !== 401) return <div className="boot"><Failed message={me.error.message} retry={me.refetch} /></div>;
  if (PHONE) return <Welcome />;
  return <Auth onSignedIn={(c) => { setCode(c); client.clear(); void client.invalidateQueries(); void me.refetch(); }} />;
}

export const Logo = () => (
  <span className="logo"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#16204a" /><path d="M23.4 6v20" stroke="#f0634c" strokeWidth="1.2" strokeLinecap="round" /><rect x="7" y="18.6" width="13.5" height="4" rx="1" fill="#ffe16a" /><path d="M10.5 8v13.3H19" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg><b dir="ltr">Lessonly</b></span>
);

const NAV = [
  { to: '/', label: 'היום', icon: House },
  { to: '/calendar', label: 'יומן', icon: CalendarDays },
  { to: '/students', label: 'תלמידים', icon: Users },
  { to: '/homework', label: 'שיעורי בית', icon: BookOpenCheck },
  { to: '/payments', label: 'תשלומים', icon: Wallet },
  { to: '/reports', label: 'דוחות', icon: ChartColumn },
  { to: '/settings', label: 'הגדרות', icon: Settings },
];

function Shell({ code, onCode }: { code: string | null; onCode: () => void }) {
  const { open } = useSheets();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const online = useOnline();

  useEffect(() => { if (code) { open({ k: 'recovery', code }); onCode(); } }, [code]);

  // Links from a push notification and from the app icon's shortcuts.
  useEffect(() => {
    const lesson = params.get('lesson'), fresh = params.get('new');
    if (!lesson && !fresh) return;
    setParams({}, { replace: true });
    setTimeout(() => open(lesson ? { k: 'lesson', id: lesson } : { k: 'lesson-form' }), 0);
  }, [params]);

  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.('input,textarea,select');
      if ((e.key === 'k' || e.code === 'KeyK') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!document.querySelector('.sheet')) open({ k: 'search' }); }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.sheet')) return;
      if (e.key === '/' || e.code === 'Slash') { e.preventDefault(); open({ k: 'search' }); }
      if (e.code === 'KeyN') { e.preventDefault(); open({ k: 'lesson-form' }); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')!.focus(); }}>דילוג לתוכן</a>
      <aside className="side">
        <Link to="/" aria-label="Lessonly – למסך הראשי"><Logo /></Link>
        <Button kind="primary" icon={<Plus size={19} />} onClick={() => open({ k: 'lesson-form' })}>שיעור חדש</Button>
        <nav aria-label="ראשי">{NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'}><n.icon size={20} />{n.label}</NavLink>)}</nav>
        <div className="side-end"><BellButton label /><button className="side-btn" onClick={() => open({ k: 'search' })}><Search size={20} />חיפוש<kbd>/</kbd></button></div>
      </aside>
      <header className="top">
        <Link to="/" aria-label="Lessonly – למסך הראשי"><Logo /></Link>
        <span /><button className="icon-btn" aria-label="חיפוש" onClick={() => open({ k: 'search' })}><Search size={22} /></button><BellButton />
      </header>
      <main id="main" tabIndex={-1}>
        {!online && !PHONE && <p className="notice red offline"><WifiOff size={17} />אין חיבור לאינטרנט. אפשר לצפות במה שכבר נטען, ושמירה תתאפשר כשהחיבור יחזור.</p>}
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/students" element={<Students />} />
            <Route path="/students/:id" element={<StudentPage />} />
            <Route path="/homework" element={<Homework />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Empty icon={<Search />} title="העמוד לא נמצא" action={<Link className="btn soft" to="/">למסך הראשי</Link>} />} />
          </Routes>
        </Suspense>
      </main>
      <nav className="bottom" aria-label="ראשי">
        {NAV.slice(0, 2).map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'}><n.icon size={23} />{n.label}</NavLink>)}
        <button className="plus" aria-label="הוספה" onClick={() => open({ k: 'add' })}><Plus size={26} /></button>
        <NavLink to="/students"><Users size={23} />תלמידים</NavLink>
        <button data-active={/homework|payments|reports|settings/.test(location.pathname) || undefined} onClick={() => open({ k: 'more' })}><Ellipsis size={23} />עוד</button>
      </nav>
    </div>
  );
}

function useOnline() {
  const [on, set] = useState(navigator.onLine);
  useEffect(() => {
    const f = () => set(navigator.onLine);
    addEventListener('online', f); addEventListener('offline', f);
    return () => { removeEventListener('online', f); removeEventListener('offline', f); };
  }, []);
  return on;
}

function BellButton({ label }: { label?: boolean }) {
  const { open } = useSheets();
  // Checked once a minute while the app is on screen.
  const { data = [] } = useApi<Notification[]>('/api/notifications');
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') void client.invalidateQueries({ queryKey: ['/api/notifications'] }); }, 60_000);
    return () => clearInterval(t);
  }, []);
  const n = data.filter((x) => !x.read_at).length;
  return (
    <button className={label ? 'side-btn' : 'icon-btn'} aria-label={n ? `תזכורות, ${n} חדשות` : 'תזכורות'} onClick={() => open({ k: 'bell' })}>
      <span className="bell"><Bell size={label ? 20 : 22} />{n > 0 && <i>{n > 9 ? '9+' : n}</i>}</span>{label && 'תזכורות'}
    </button>
  );
}

function AddSheet() {
  const { swap } = useSheets();
  const items: [Sheet, string, string, typeof Plus][] = [
    [{ k: 'lesson-form' }, 'שיעור', 'קביעת שיעור ביומן', CalendarDays], [{ k: 'payment-form' }, 'תשלום', 'רישום תשלום שהתקבל', Wallet],
    [{ k: 'homework-form' }, 'שיעורי בית', 'משימה לתלמיד', BookOpenCheck], [{ k: 'student-form' }, 'תלמיד', 'פתיחת תיק חדש', UserPlus],
  ];
  return <SheetFrame title="מה להוסיף?"><div className="menu">{items.map(([s, t, sub, Icon]) => <button key={t} onClick={() => swap(s)}><Icon size={22} /><span><b>{t}</b><small>{sub}</small></span></button>)}</div></SheetFrame>;
}

function MoreSheet() {
  const me = useMe();
  const navigate = useNavigate();
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  const signOut = useSignOut();
  return (
    <SheetFrame title={me.name} sub={PHONE ? undefined : me.email}>
      <div className="menu">
        {NAV.slice(3).map((n) => <button key={n.to} onClick={() => navigate(n.to, { replace: true })}><n.icon size={22} /><span><b>{n.label}</b></span></button>)}
        <button onClick={() => { setTheme(dark ? 'light' : 'dark'); setDark(!dark); }}>{dark ? <Sun size={22} /> : <Moon size={22} />}<span><b>{dark ? 'מצב בהיר' : 'מצב כהה'}</b>{getTheme() === 'auto' && <small>כרגע לפי המכשיר</small>}</span></button>
        {!PHONE && <button onClick={signOut}><LogOut size={22} /><span><b>יציאה מהחשבון</b></span></button>}
      </div>
    </SheetFrame>
  );
}

export function useSignOut() {
  const [save] = useSave();
  return async () => {
    await save('POST', '/api/auth/logout', undefined, () => true);
    location.replace('/');
  };
}
