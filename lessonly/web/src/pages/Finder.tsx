import { Bell, BookOpenCheck, CalendarDays, SearchX, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { METHOD_LABEL, money } from '../../../shared/text.ts';
import { fmtDate, fmtMin, fmtRelative, nowIn } from '../../../shared/time.ts';
import type { Notification, SearchResult } from '../../../shared/types.ts';
import { useApi, useMe, useSave } from '../api.ts';
import { type Sheet, SheetFrame, useSheets } from '../sheets.tsx';
import { Avatar, Button, Choice, Empty, Loading, PayTag, Ready, SearchInput, StatusTag, useDebounced } from '../ui.tsx';

type Kind = 'all' | 'students' | 'lessons' | 'payments' | 'homework';

export function SearchSheet() {
  const me = useMe();
  const navigate = useNavigate();
  const { open } = useSheets();
  const today = nowIn(me.timezone).date;
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const q = useDebounced(text.trim(), 150);
  const res = useApi<SearchResult>(q ? `/api/search?q=${encodeURIComponent(q)}` : null, true);
  const d = res.data;
  const on = (k: Kind) => kind === 'all' || kind === k;
  const groups = d && q ? [
    on('students') && d.students.length > 0 && <section key="s"><h3>תלמידים</h3>{d.students.map((s) => <button key={s.id} onClick={() => navigate(`/students/${s.id}`, { replace: true })}><Avatar name={s.name} /><span><b>{s.name}</b><small>{[s.subject, s.phone, s.archived && 'בארכיון'].filter(Boolean).join(' · ')}</small></span></button>)}</section>,
    on('lessons') && d.lessons.length > 0 && <section key="l"><h3>שיעורים</h3>{d.lessons.map((l) => <button key={l.id} onClick={() => open({ k: 'lesson', id: l.id })}><span className="avatar"><CalendarDays size={17} /></span><span><b>{l.student_name} · {fmtRelative(l.date, today)}, {fmtMin(l.start_min)}</b><small>{l.learned || l.topics || l.subject}</small></span><span className="tags"><StatusTag l={l} /><PayTag l={l} /></span></button>)}</section>,
    on('payments') && d.payments.length > 0 && <section key="p"><h3>תשלומים</h3>{d.payments.map((p) => <button key={p.id} onClick={() => open({ k: 'payment-form', id: p.id })}><span className="avatar"><Wallet size={17} /></span><span><b>{money(p.amount)} · {p.student_name}</b><small>{[METHOD_LABEL[p.method], fmtDate(p.paid_on), p.note].filter(Boolean).join(' · ')}</small></span></button>)}</section>,
    on('homework') && d.homework.length > 0 && <section key="h"><h3>שיעורי בית</h3>{d.homework.map((h) => <button key={h.id} onClick={() => open({ k: 'homework-form', id: h.id })}><span className="avatar"><BookOpenCheck size={17} /></span><span><b>{h.student_name}</b><small>{h.details}</small></span></button>)}</section>,
  ].filter(Boolean) : [];
  return (
    <SheetFrame title="חיפוש" wide>
      <div data-autofocus-wrap><SearchBox value={text} onChange={setText} /></div>
      <Choice label="סוג" value={kind} onChange={setKind} options={[{ value: 'all', label: 'הכול' }, { value: 'students', label: 'תלמידים' }, { value: 'lessons', label: 'שיעורים' }, { value: 'payments', label: 'תשלומים' }, { value: 'homework', label: 'שיעורי בית' }]} />
      <div className="results" data-stale={res.isPlaceholderData || undefined}>
        {!q ? <p className="calm">שם של תלמיד, נושא שנלמד, הערה או משימה.</p> : !d ? <Loading rows={3} /> : groups.length ? groups : <Empty icon={<SearchX size={26} />} title={`לא נמצא דבר עבור „${q}”`} />}
      </div>
    </SheetFrame>
  );
}
const SearchBox = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <div ref={(el) => { el?.querySelector('input')?.setAttribute('data-autofocus', ''); }}><SearchInput value={value} onChange={onChange} placeholder="מה לחפש?" /></div>
);

const ICONS = { lesson: CalendarDays, payment: Wallet, homework: BookOpenCheck };

export function BellSheet() {
  const me = useMe();
  const navigate = useNavigate();
  const { open } = useSheets();
  const [save, busy] = useSave();
  const q = useApi<Notification[]>('/api/notifications');
  const today = nowIn(me.timezone).date;
  const unread = (q.data ?? []).filter((n) => !n.read_at).length;
  const act = async (n: Notification) => {
    if (!n.read_at) void save('POST', '/api/notifications/read', { id: n.id });
    const to: Sheet | null = n.kind === 'lesson' && n.ref_id ? { k: 'lesson', id: n.ref_id } : n.kind === 'homework' && n.ref_id ? { k: 'homework-form', id: n.ref_id } : null;
    if (to) open(to); else if (n.student_id) navigate(`/students/${n.student_id}`, { replace: true });
  };
  return (
    <SheetFrame title="תזכורות" footer={unread > 0 ? <Button busy={busy} onClick={() => save('POST', '/api/notifications/read')}>סימון הכול כנקרא</Button> : undefined}>
      <Ready q={q}>{(list) => (list.length ? (
        <div className="results">{list.map((n) => {
          const Icon = ICONS[n.kind], at = nowIn(me.timezone, new Date(n.created_at));
          return <button key={n.id} data-unread={!n.read_at || undefined} onClick={() => act(n)}><span className="avatar"><Icon size={17} /></span><span><b>{n.title}</b><small>{n.body}</small></span><time>{at.date === today ? fmtMin(at.min) : fmtRelative(at.date, today)}</time></button>;
        })}</div>
      ) : <Empty icon={<Bell size={26} />} title="אין תזכורות">כאן יופיעו שיעורים שמתקרבים, תשלומים פתוחים ושיעורי בית שלא הוגשו.</Empty>)}</Ready>
    </SheetFrame>
  );
}
