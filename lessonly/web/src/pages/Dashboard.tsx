import { BookOpenCheck, CalendarPlus, Check, ChevronLeft, MessageCircle, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { count, fromStudents } from '../../../shared/text.ts';
import { diffDays, fmtLong, fmtMin, fmtRelative, MONTHS, nowIn } from '../../../shared/time.ts';
import type { Dashboard as Data, Lesson } from '../../../shared/types.ts';
import { client, useApi, useMe } from '../api.ts';
import { PHONE } from '../edition.ts';
import { BackupReminder } from '../phone/Start.tsx';
import { useSheets } from '../sheets.tsx';
import { Avatar, Button, Empty, Money, PayTag, Ready, StatusTag } from '../ui.tsx';

function useNow(tz: string) {
  const [now, set] = useState(() => nowIn(tz));
  useEffect(() => {
    const t = setInterval(() => set((old) => {
      const n = nowIn(tz);
      if (n.date !== old.date) void client.invalidateQueries();
      return n.min === old.min && n.date === old.date ? old : n;
    }), 5000);
    return () => clearInterval(t);
  }, [tz]);
  return now;
}

const greeting = (min: number) => (min < 300 ? 'לילה טוב' : min < 720 ? 'בוקר טוב' : min < 1020 ? 'צהריים טובים' : min < 1260 ? 'ערב טוב' : 'לילה טוב');

const NOW = 'מתקיים עכשיו';

function until(l: Lesson, now: { date: string; min: number }): string {
  const left = diffDays(l.date, now.date) * 1440 + l.start_min - now.min;
  if (left <= 0) return NOW;
  if (left < 60) return `בעוד ${count(left, 'דקה', 'דקות')}`;
  if (l.date === now.date) {
    const h = Math.floor(left / 60), m = left % 60;
    return `בעוד ${h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`}${m ? ` ו־${m} דק׳` : ''}`;
  }
  return fmtRelative(l.date, now.date);
}

export function Dashboard() {
  const me = useMe();
  const now = useNow(me.timezone);
  const q = useApi<Data>('/api/dashboard');
  return (
    <>
      <div className="page-head"><div><h1>{greeting(now.min)}, {me.name.split(' ')[0]}</h1><p>{fmtLong(now.date)}</p></div></div>
      <Ready q={q} rows={6}>{(d) => (d.students_total === 0 ? <Start /> : <>{PHONE && <BackupReminder />}<Board d={d} now={now} /></>)}</Ready>
    </>
  );
}

function Start() {
  const { open } = useSheets();
  return (
    <div className="card">
      <Empty icon={<CalendarPlus size={30} />} title="היומן מוכן לשיעור הראשון"
        action={<div className="actions center"><Button kind="primary" icon={<CalendarPlus size={18} />} onClick={() => open({ k: 'lesson-form' })}>קביעת שיעור</Button><Button icon={<UserPlus size={18} />} onClick={() => open({ k: 'student-form' })}>הוספת תלמיד</Button></div>}>
        אפשר לקבוע שיעור ולהקליד שם של תלמיד חדש: התיק שלו ייפתח לבד.
      </Empty>
    </div>
  );
}

function Board({ d, now }: { d: Data; now: { date: string; min: number } }) {
  const { open } = useSheets();
  const next = d.next_lesson;
  const started = !!next && until(next, now) === NOW;
  // The big button always belongs to the lesson that is on now, or to the last
  // one that ended today. Never to a lesson that has not begun.
  const ended = d.to_document.filter((l) => l.date === d.today).sort((a, b) => b.start_min - a.start_min)[0] ?? null;
  const finish = started ? next : ended;
  const shown = next ?? ended;
  const earlier = d.to_document.filter((l) => l.date !== d.today);
  return (
    <div className="board">
      <section className="next" aria-label="השיעור הבא">
        {shown ? (
          <button className="next-main" onClick={() => open({ k: 'lesson', id: shown.id })}>
            <small>{shown !== next ? `הסתיים ב־${fmtMin(shown.start_min + shown.duration)}` : started ? NOW : `השיעור הבא · ${until(shown, now)}`}</small>
            <strong><mark>{shown.student_name}</mark></strong>
            <span>{shown.date !== now.date && `${fmtRelative(shown.date, now.date)}, `}<bdi>{fmtMin(shown.start_min)}–{fmtMin(shown.start_min + shown.duration)}</bdi>{shown.subject && ` · ${shown.subject}`}</span>
          </button>
        ) : <div className="next-main"><small>השיעור הבא</small><strong>אין שיעורים קרובים</strong><span>הזמן לקבוע את השיעור הבא</span></div>}
        <div className="next-act">
          {finish && <Button kind="finish" icon={<Check size={20} />} onClick={() => open({ k: 'finish', id: finish.id })}>סיום שיעור ותיעוד</Button>}
          {finish && finish !== shown && <span className="next-for">{finish.student_name}, השיעור של {fmtMin(finish.start_min)}</span>}
          {!shown && <Button kind="finish" icon={<CalendarPlus size={19} />} onClick={() => open({ k: 'lesson-form' })}>קביעת שיעור</Button>}
          {next && !started && <button className="quiet" data-alone={!finish || undefined} onClick={() => open({ k: 'share', kind: 'lesson', id: next.id })}><MessageCircle size={17} />{finish ? `תזכורת ל${next.student_name}` : 'תזכורת בוואטסאפ'}</button>}
        </div>
      </section>

      <section className="stats" aria-label="במספרים">
        <Link to="/students"><small>תלמידים פעילים</small><strong>{d.students_active}</strong><span>{count(d.lessons_week, 'שיעור אחד', 'שיעורים')} השבוע</span></Link>
        <Link to="/reports"><small>הכנסות {MONTHS[Number(d.today.slice(5, 7)) - 1]}</small><strong><Money v={d.income_month} /></strong>
          <span>{d.income_prev_month ? <>בחודש הקודם: <Money v={d.income_prev_month} /></> : count(d.payments_month, 'תשלום אחד', 'תשלומים')}</span></Link>
        <Link to="/payments?tab=debts" data-alert={d.debt_total > 0 || undefined}><small>טרם התקבלו</small><strong><Money v={d.debt_total} /></strong><span>{d.debts.length ? fromStudents(d.debts.length) : 'אין חובות פתוחים'}</span></Link>
        <Link to="/homework?status=submitted"><small>שיעורי בית לבדיקה</small><strong>{d.homework_review.length}</strong><span>{d.homework_overdue ? `ועוד ${d.homework_overdue} לא הוגשו בזמן` : 'אין איחורים'}</span></Link>
      </section>

      <div className="board-main">
        <section className="page" aria-labelledby="today-h">
          <header><h2 id="today-h">השיעורים של היום</h2><Button small icon={<CalendarPlus size={17} />} onClick={() => open({ k: 'lesson-form', date: d.today })}>הוספה</Button></header>
          {d.lessons_today.length ? (
            <ol>{d.lessons_today.map((l) => <Line key={l.id} l={l} now={now} />)}</ol>
          ) : <p className="page-empty">אין שיעורים היום.</p>}
        </section>
        {earlier.length > 0 && (
          <section className="page" aria-labelledby="doc-h">
            <header><h2 id="doc-h">מחכים לתיעוד</h2><span className="hint">שיעורים שעברו ועוד לא נסגרו</span></header>
            <ol>{earlier.slice(0, 6).map((l) => <Line key={l.id} l={l} now={now} dated />)}</ol>
            {earlier.length > 6 && <Link className="more" to="/calendar?view=list&status=scheduled&range=past">עוד {earlier.length - 6}<ChevronLeft size={16} /></Link>}
          </section>
        )}
      </div>

      <div className="board-side">
        <section className="card" aria-labelledby="debt-h">
          <header><h2 id="debt-h">תשלומים פתוחים</h2>{d.debts.length > 0 && <Link className="more" to="/payments?tab=debts">הכול<ChevronLeft size={16} /></Link>}</header>
          {d.debts.length ? <ul className="rows">{d.debts.slice(0, 4).map((x) => (
            <li key={x.student_id}><Link to={`/students/${x.student_id}`}><Avatar name={x.student_name} /><span><b>{x.student_name}</b><small>{count(x.lessons, 'שיעור אחד', 'שיעורים')}</small></span></Link>
              <Money v={x.debt} className="owed" />
              <button className="icon-btn" aria-label={`תזכורת תשלום ל${x.student_name}`} onClick={() => open({ k: 'share', kind: 'payment', id: x.student_id })}><MessageCircle size={18} /></button></li>
          ))}</ul> : <p className="calm">הכול שולם.</p>}
        </section>
        <section className="card" aria-labelledby="hw-h">
          <header><h2 id="hw-h">שיעורי בית לבדיקה</h2>{d.homework_review.length > 0 && <Link className="more" to="/homework?status=submitted">הכול<ChevronLeft size={16} /></Link>}</header>
          {d.homework_review.length ? <ul className="rows">{d.homework_review.slice(0, 4).map((h) => (
            <li key={h.id}><button className="row-main" onClick={() => open({ k: 'homework-form', id: h.id })}><Avatar name={h.student_name} /><span><b>{h.student_name}</b><small>{h.details}</small></span></button>
              <Button small icon={<BookOpenCheck size={16} />} onClick={() => open({ k: 'homework-form', id: h.id, review: true })}>בדיקה</Button></li>
          ))}</ul> : <p className="calm">אין הגשות שמחכות.</p>}
        </section>
      </div>
    </div>
  );
}

function Line({ l, now, dated }: { l: Lesson; now: { date: string; min: number }; dated?: boolean }) {
  const { open } = useSheets();
  const started = l.date < now.date || l.start_min <= now.min;
  const live = l.status === 'scheduled' && l.date === now.date && started && l.start_min + l.duration > now.min;
  return (
    <li data-off={l.status === 'cancelled' || l.status === 'no_show' || undefined} data-live={live || undefined}>
      <button className="line" onClick={() => open({ k: 'lesson', id: l.id })}>
        <time>{fmtMin(l.start_min)}{dated && <small>{fmtRelative(l.date, now.date).replace('יום ', '')}</small>}</time>
        <span><b>{l.student_name}</b><small>{[l.subject, `${l.duration} דק׳`].filter(Boolean).join(' · ')}</small></span>
        <span className="tags">{l.status !== 'scheduled' && <StatusTag l={l} />}<PayTag l={l} /></span>
      </button>
      {l.status === 'scheduled' && started && <Button kind="finish" small icon={<Check size={17} />} onClick={() => open({ k: 'finish', id: l.id })} aria-label={`סיום ותיעוד של השיעור עם ${l.student_name}`}>סיום ותיעוד</Button>}
      {l.status === 'completed' && !l.documented_at && <Button small onClick={() => open({ k: 'finish', id: l.id })}>תיעוד</Button>}
    </li>
  );
}
