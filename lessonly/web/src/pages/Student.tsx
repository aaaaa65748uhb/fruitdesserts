import { Archive, ArchiveRestore, BookOpenCheck, CalendarPlus, ChevronRight, Mail, MessageCircle, Pencil, Phone, Trash2, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { count, METHOD_LABEL, whatsappPhone, whatsappUrl } from '../../../shared/text.ts';
import { fmtDate, fmtMin, fmtRelative, nowIn } from '../../../shared/time.ts';
import type { StudentDetail, StudentNote } from '../../../shared/types.ts';
import { useApi, useMe, useSave } from '../api.ts';
import { useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Area, Avatar, Button, Choice, Empty, Failed, HomeworkTag, Loading, Money, PayTag, StatusTag, Tag } from '../ui.tsx';

type Tab = 'lessons' | 'payments' | 'homework' | 'progress';

export default function StudentPage() {
  const { id } = useParams();
  const q = useApi<StudentDetail>(`/api/students/${id}`);
  if (q.data) return <Profile s={q.data} />;
  return <><Link className="back" to="/students"><ChevronRight size={18} />תלמידים</Link>{q.error ? <Failed message={q.error.message} retry={q.refetch} /> : <Loading rows={7} />}</>;
}

function Profile({ s }: { s: StudentDetail }) {
  const me = useMe();
  const { open } = useSheets();
  const [save, busy] = useSave();
  const [params, setParams] = useSearchParams();
  const tab = (['lessons', 'payments', 'homework', 'progress'] as const).find((t) => t === params.get('tab')) ?? 'lessons';
  const today = nowIn(me.timezone).date;
  const pending = s.homework.filter((h) => h.status === 'pending');
  const held = s.lessons.filter((l) => l.status === 'completed');
  const openLessons = s.lessons.filter((l) => l.billable && l.paid < l.charge).length;
  const upcoming = s.lessons.filter((l) => l.status === 'scheduled' && l.date >= today).reverse();
  const past = s.lessons.filter((l) => !(l.status === 'scheduled' && l.date >= today));

  const row = (l: StudentDetail['lessons'][number]) => (
    <li key={l.id} data-off={l.status === 'cancelled' || l.status === 'no_show' || undefined}>
      <button className="line dated" onClick={() => open({ k: 'lesson', id: l.id })}>
        <time>{fmtDate(l.date).replace(/\.\d{4}$/, '')}<small>{fmtMin(l.start_min)}</small></time>
        <span><b>{l.learned || (l.status === 'scheduled' ? fmtRelative(l.date, today) : 'ללא תיעוד')}</b><small>{[l.topics, l.homework_count ? 'ניתנו שיעורי בית' : '', l.date.slice(0, 4) !== today.slice(0, 4) ? l.date.slice(0, 4) : ''].filter(Boolean).join(' · ')}</small></span>
        <span className="tags"><StatusTag l={l} /><PayTag l={l} /></span>
      </button>
    </li>
  );

  return (
    <>
      <Link className="back" to="/students"><ChevronRight size={18} />תלמידים</Link>
      <div className="profile">
        <Avatar name={s.name} big />
        <div className="profile-name"><h1>{s.name}</h1><p>{[s.subject, count(held.length, 'שיעור אחד התקיים', 'שיעורים התקיימו')].filter(Boolean).join(' · ')}{s.archived && <> · <Tag tone="gray">בארכיון</Tag></>}</p></div>
        <div className="contact">
          {s.phone && whatsappPhone(s.phone) && <a className="btn soft small" href={whatsappUrl(s.phone, '')} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /><span>וואטסאפ</span></a>}
          {s.phone && <a className="btn soft small" href={`tel:${s.phone.replace(/[^\d+*#]/g, '')}`} aria-label={`חיוג ל${s.phone}`}><Phone size={17} /><span dir="ltr">{s.phone}</span></a>}
          {s.email && <a className="btn soft small" href={`mailto:${s.email}`} aria-label={`אימייל ל${s.email}`}><Mail size={17} /><span>אימייל</span></a>}
          <Button small icon={<Pencil size={16} />} onClick={() => open({ k: 'student-form', id: s.id })}>עריכה</Button>
        </div>
      </div>

      <div className="stats three">
        <div data-alert={s.debt > 0 || undefined}><small>{s.debt === 0 && s.credit > 0 ? 'יתרת זכות' : 'יתרת חוב'}</small><strong><Money v={s.debt === 0 && s.credit > 0 ? s.credit : s.debt} /></strong><span>{s.debt > 0 ? count(openLessons, 'שיעור אחד', 'שיעורים') : s.credit > 0 ? 'תקוזז מהשיעורים הבאים' : 'הכול שולם'}</span></div>
        <div><small>השיעור הבא</small><strong className="txt">{s.next_date ? fmtRelative(s.next_date, today) : 'לא נקבע'}</strong><span>{s.next_date ? fmtMin(s.next_min!) : 'אפשר לקבוע עכשיו'}</span></div>
        <div><small>מחיר לשיעור</small><strong><Money v={s.price} /></strong><span>{s.duration} דקות</span></div>
      </div>

      <div className="actions">
        <Button kind="primary" icon={<CalendarPlus size={18} />} onClick={() => open({ k: 'lesson-form', student: s.id })}>שיעור</Button>
        <Button icon={<Wallet size={18} />} onClick={() => open({ k: 'payment-form', student: s.id })}>תשלום</Button>
        <Button icon={<BookOpenCheck size={18} />} onClick={() => open({ k: 'homework-form', student: s.id })}>שיעורי בית</Button>
        {s.debt > 0 && <Button icon={<MessageCircle size={18} />} onClick={() => open({ k: 'share', kind: 'payment', id: s.id })}>תזכורת תשלום</Button>}
      </div>

      <Choice label="חלקי התיק" value={tab} onChange={(t: Tab) => setParams({ tab: t }, { replace: true })} options={[{ value: 'lessons', label: 'שיעורים' }, { value: 'payments', label: 'תשלומים' }, { value: 'homework', label: 'שיעורי בית' }, { value: 'progress', label: 'התקדמות' }]} />

      {tab === 'lessons' && (s.lessons.length ? <>
        {upcoming.length > 0 && <section className="page"><header><h2>קרובים</h2><span className="hint">{upcoming.length}</span></header><ol>{upcoming.slice(0, 5).map(row)}</ol>{upcoming.length > 5 && <p className="page-empty">ועוד {upcoming.length - 5} שיעורים ביומן</p>}</section>}
        {past.length > 0 && <section className="page"><header><h2>היסטוריית שיעורים</h2><span className="hint">{past.length}</span></header><ol>{past.map(row)}</ol></section>}
      </> : <Empty icon={<CalendarPlus size={28} />} title="עוד לא נקבעו שיעורים" />)}

      {tab === 'payments' && (s.payments.length ? (
        <section className="card"><header><h2>היסטוריית תשלומים</h2><span className="hint">סה״כ <Money v={s.payments.reduce((a, p) => a + p.amount, 0)} /></span></header>
          <ul className="rows">{s.payments.map((p) => (
            <li key={p.id}><button className="row-main" onClick={() => open({ k: 'payment-form', id: p.id })}><span><b><Money v={p.amount} /></b><small>{[METHOD_LABEL[p.method], p.lesson_date && `עבור השיעור ב־${fmtDate(p.lesson_date)}`, p.note].filter(Boolean).join(' · ')}</small></span><time>{fmtDate(p.paid_on)}</time></button></li>
          ))}</ul></section>
      ) : <Empty icon={<Wallet size={28} />} title="עוד לא נרשמו תשלומים" />)}

      {tab === 'homework' && (s.homework.length ? (
        <section className="card"><header><h2>שיעורי בית</h2>{pending.length > 0 && <Button small icon={<MessageCircle size={16} />} onClick={() => open({ k: 'share', kind: 'homework', id: s.id })}>תזכורת על {count(pending.length, 'משימה אחת', 'משימות')}</Button>}</header>
          <ul className="rows">{s.homework.map((h) => (
            <li key={h.id}><button className="row-main" onClick={() => open({ k: 'homework-form', id: h.id })}><span><b>{h.details}</b><small>{[`ניתן ${fmtDate(h.given_on)}`, h.due_on && `להגשה ${fmtDate(h.due_on)}`, h.grade && `ציון ${h.grade}`, h.feedback].filter(Boolean).join(' · ')}</small></span><HomeworkTag h={h} /></button>
              {h.status !== 'reviewed' && <Button small busy={busy} onClick={() => (h.status === 'pending' ? save('PATCH', `/api/homework/${h.id}`, { status: 'submitted' }) : open({ k: 'homework-form', id: h.id, review: true }))}>{h.status === 'pending' ? 'הוגש' : 'בדיקה'}</Button>}</li>
          ))}</ul></section>
      ) : <Empty icon={<BookOpenCheck size={28} />} title="עוד לא ניתנו שיעורי בית" />)}

      {tab === 'progress' && <Progress s={s} />}

      <div className="actions quiet-actions">
        <Button kind="ghost" small busy={busy} icon={s.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />} onClick={async () => { if (await save('PATCH', `/api/students/${s.id}`, { archived: !s.archived })) toast(s.archived ? `${s.name} חזר לרשימת הפעילים` : `${s.name} עבר לארכיון`); }}>{s.archived ? 'החזרה מהארכיון' : 'העברה לארכיון'}</Button>
        <Button kind="ghost" small icon={<Trash2 size={17} />} onClick={() => open({ k: 'delete-student', id: s.id })}>מחיקת התלמיד</Button>
      </div>
    </>
  );
}

function Progress({ s }: { s: StudentDetail }) {
  const { open } = useSheets();
  const [save, busy] = useSave();
  const [text, setText] = useState('');
  const improve = s.lessons.filter((l) => l.improve).slice(0, 8);
  const graded = s.homework.filter((h) => h.grade).slice(0, 8);
  const add = async () => { if (text.trim() && await save('POST', `/api/students/${s.id}/progress`, { text })) setText(''); };
  return (
    <>
      <section className="card"><header><h2>הערות</h2><Button small icon={<Pencil size={16} />} onClick={() => open({ k: 'student-form', id: s.id })}>עריכה</Button></header>{s.notes ? <p className="pre">{s.notes}</p> : <p className="calm">אין הערות קבועות.</p>}</section>
      <section className="card"><header><h2>יומן התקדמות</h2></header>
        <form className="note-form" onSubmit={(e) => { e.preventDefault(); void add(); }}><Area value={text} onChange={(e) => setText(e.target.value)} placeholder="מה השתנה לאחרונה? למשל: פותר לבד משוואות עם שני נעלמים" aria-label="רישום חדש" /><Button type="submit" busy={busy} disabled={!text.trim()}>הוספה</Button></form>
        {s.progress.length > 0 && <ul className="rows notes">{s.progress.map((n) => <Note key={n.id} n={n} />)}</ul>}
      </section>
      {(improve.length > 0 || graded.length > 0) && (
        <div className="two">
          {improve.length > 0 && <section className="card"><header><h2>מה לשפר, מהשיעורים</h2></header><ul className="rows">{improve.map((l) => <li key={l.id}><button className="row-main" onClick={() => open({ k: 'lesson', id: l.id })}><span><b>{l.improve}</b></span><time>{fmtDate(l.date)}</time></button></li>)}</ul></section>}
          {graded.length > 0 && <section className="card"><header><h2>ציונים</h2></header><ul className="rows">{graded.map((h) => <li key={h.id}><button className="row-main" onClick={() => open({ k: 'homework-form', id: h.id })}><span><b>{h.grade}</b><small>{h.details}</small></span><time>{fmtDate(h.given_on)}</time></button></li>)}</ul></section>}
        </div>
      )}
    </>
  );
}

function Note({ n }: { n: StudentNote }) {
  const [save, busy] = useSave();
  const [edit, setEdit] = useState<string | null>(null);
  if (edit !== null) {
    return (
      <li className="editing"><Area autoFocus value={edit} onChange={(e) => setEdit(e.target.value)} aria-label="עריכת הרישום" />
        <div className="actions"><Button small kind="primary" busy={busy} disabled={!edit.trim()} onClick={async () => { if (await save('PATCH', `/api/progress/${n.id}`, { text: edit })) setEdit(null); }}>שמירה</Button><Button small kind="ghost" onClick={() => setEdit(null)}>ביטול</Button></div></li>
    );
  }
  return (
    <li><span className="row-main"><span><b className="pre">{n.text}</b><small>{fmtDate(n.date)}</small></span></span>
      <button className="icon-btn" aria-label="עריכת הרישום" onClick={() => setEdit(n.text)}><Pencil size={16} /></button>
      <button className="icon-btn" aria-label="מחיקת הרישום" disabled={busy} onClick={async () => {
        if (await save('DELETE', `/api/progress/${n.id}`)) toast('הרישום נמחק', { action: { label: 'ביטול', run: () => void save('POST', `/api/students/${n.student_id}/progress`, { text: n.text, date: n.date }) } });
      }}><Trash2 size={16} /></button></li>
  );
}
