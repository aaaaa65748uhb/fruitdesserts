import { ChevronLeft, MessageCircle, Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { count, METHOD_LABEL } from '../../../shared/text.ts';
import { addMonths, endOfMonth, fmtDate, fmtDayMonth, MONTHS, nowIn, startOfMonth } from '../../../shared/time.ts';
import { type DebtRow, METHODS, type Method, type Payment } from '../../../shared/types.ts';
import { useApi, useMe } from '../api.ts';
import { useSheets } from '../sheets.tsx';
import { Avatar, Button, Choice, Empty, Full, Input, Money, Ready, SearchInput, Select, useDebounced } from '../ui.tsx';

type Range = 'month' | 'prev' | 'year' | 'all' | 'custom';

export default function Payments() {
  const { open } = useSheets();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'debts' ? 'debts' : 'received';
  return (
    <>
      <div className="page-head"><h1>תשלומים</h1><Button kind="primary" icon={<Plus size={18} />} onClick={() => open({ k: 'payment-form' })}>רישום תשלום</Button></div>
      <Choice label="תצוגה" value={tab} onChange={(t) => setParams(t === 'debts' ? { tab: 'debts' } : {}, { replace: true })} options={[{ value: 'received', label: 'התקבלו' }, { value: 'debts', label: 'חובות פתוחים' }]} />
      {tab === 'debts' ? <Debts /> : <Received />}
    </>
  );
}

function Received() {
  const me = useMe();
  const { open } = useSheets();
  const today = nowIn(me.timezone).date;
  const [text, setText] = useState('');
  const [method, setMethod] = useState<Method | ''>('');
  const [range, setRange] = useState<Range>('month');
  const [from, setFrom] = useState(startOfMonth(today));
  const [to, setTo] = useState(today);
  const q = useDebounced(text);
  const prev = addMonths(startOfMonth(today), -1);
  const span: Record<Range, [string, string] | null> = { month: [startOfMonth(today), endOfMonth(today)], prev: [prev, endOfMonth(prev)], year: [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`], all: null, custom: from && to ? [from, to] : null };
  const u = new URLSearchParams();
  if (q.trim()) u.set('q', q.trim());
  if (method) u.set('method', method);
  if (span[range]) { u.set('from', span[range]![0]); u.set('to', span[range]![1]); }
  const res = useApi<Payment[]>(`/api/payments?${u}`, true);
  return (
    <>
      <div className="filters">
        <SearchInput value={text} onChange={setText} placeholder="תלמיד או הערה" />
        <Select label="תקופה" value={range} onChange={setRange} options={[{ value: 'month', label: MONTHS[Number(today.slice(5, 7)) - 1]! }, { value: 'prev', label: MONTHS[Number(prev.slice(5, 7)) - 1]! }, { value: 'year', label: `שנת ${today.slice(0, 4)}` }, { value: 'all', label: 'כל הזמן' }, { value: 'custom', label: 'טווח תאריכים' }]} />
        <Select label="אמצעי תשלום" value={method} onChange={setMethod} options={[{ value: '', label: 'כל האמצעים' }, ...METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m] }))]} />
        {range === 'custom' && <><Input type="date" className="date" aria-label="מתאריך" value={from} onChange={(e) => setFrom(e.target.value)} /><Input type="date" className="date" aria-label="עד תאריך" value={to} onChange={(e) => setTo(e.target.value)} /></>}
      </div>
      <Ready q={res} rows={6}>{(list) => (list.length ? (
        <section className="card"><Full n={list.length} />
          <header className="sum"><span>{count(list.length, 'תשלום אחד', 'תשלומים')}</span><strong><Money v={list.reduce((a, p) => a + p.amount, 0)} /></strong></header>
          <ul className="rows">{list.map((p) => (
            <li key={p.id}><button className="row-main" onClick={() => open({ k: 'payment-form', id: p.id })}><Avatar name={p.student_name} />
              <span><b>{p.student_name}</b><small>{[METHOD_LABEL[p.method], p.lesson_date && `שיעור ב־${fmtDate(p.lesson_date)}`, p.note].filter(Boolean).join(' · ')}</small></span>
              <span className="amount"><b><Money v={p.amount} /></b><small>{p.paid_on.slice(0, 4) === today.slice(0, 4) ? fmtDayMonth(p.paid_on) : fmtDate(p.paid_on)}</small></span></button></li>
          ))}</ul>
        </section>
      ) : <Empty icon={<Wallet size={28} />} title="אין תשלומים בתקופה הזו" action={<Button onClick={() => open({ k: 'payment-form' })}>רישום תשלום</Button>}>כאן מופיע כל תשלום שנרשם. Lessonly מתעדת תשלומים ולא גובה אותם.</Empty>)}</Ready>
    </>
  );
}

function Debts() {
  const { open } = useSheets();
  const res = useApi<DebtRow[]>('/api/debts');
  return (
    <Ready q={res}>{(list) => (list.length ? (
      <section className="card">
        <header className="sum"><span>{count(list.length, 'תלמיד אחד', 'תלמידים')}</span><strong className="owed"><Money v={list.reduce((a, d) => a + d.debt, 0)} /></strong></header>
        <ul className="rows">{list.map((d) => (
          <li key={d.student_id} className="debt"><Link className="row-main" to={`/students/${d.student_id}`}><Avatar name={d.student_name} /><span><b>{d.student_name}</b><small>{count(d.lessons, 'שיעור אחד', 'שיעורים')}, מ־{fmtDate(d.since)}</small></span><Money v={d.debt} className="owed" /><ChevronLeft size={16} className="wide-only" /></Link>
            <Button small icon={<MessageCircle size={16} />} onClick={() => open({ k: 'share', kind: 'payment', id: d.student_id })}>תזכורת</Button>
            <Button small kind="primary" onClick={() => open({ k: 'payment-form', student: d.student_id })}>התקבל תשלום</Button></li>
        ))}</ul>
      </section>
    ) : <Empty icon={<Wallet size={28} />} title="אין חובות פתוחים">שיעור שהתקיים ועוד לא שולם יופיע כאן.</Empty>)}</Ready>
  );
}
