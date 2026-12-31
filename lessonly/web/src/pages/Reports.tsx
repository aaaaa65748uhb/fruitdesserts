import { FileLink } from '../files.tsx';
import { isApple, PHONE } from '../edition.ts';
import { ChevronDown, FileSpreadsheet, Printer } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { count, fromStudents, METHOD_LABEL } from '../../../shared/text.ts';
import { fmtDate, MONTHS, nowIn } from '../../../shared/time.ts';
import type { Report } from '../../../shared/types.ts';
import { useApi, useMe } from '../api.ts';
import { MonthColumns } from '../chart.tsx';
import { Button, Money, Ready, Select } from '../ui.tsx';

const shekels = (agorot: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(agorot / 100);

export default function Reports() {
  const me = useMe();
  const thisYear = Number(nowIn(me.timezone).date.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [month, setMonth] = useState<number | null>(null);
  const q = useApi<Report>(`/api/reports?year=${year}${month ? `&month=${month}` : ''}`, true);
  const years = [...new Set([thisYear, year, ...(q.data?.years ?? [])])].sort((a, b) => b - a);
  const period = month ? `${MONTHS[month - 1]} ${year}` : `שנת ${year}`;
  return (
    <div className="reports">
      <div className="page-head">
        <h1>דוחות</h1>
        <div className="actions no-print">
          <FileLink className="btn soft" href={`/api/export.xlsx?year=${year}${month ? `&month=${month}` : ''}`}><FileSpreadsheet size={18} /><span>Excel</span></FileLink>
          {/* Printing from an app on an iPhone's home screen is not dependable. */}
          {!(PHONE && isApple()) && <Button icon={<Printer size={18} />} onClick={() => print()}>הדפסה או PDF</Button>}
        </div>
      </div>
      <p className="print-only">{me.name} · {period} · הופק ב־{fmtDate(nowIn(me.timezone).date)}</p>
      <div className="filters no-print">
        <Select label="שנה" value={String(year)} onChange={(v) => { setYear(Number(v)); setMonth(null); }} options={years.map((y) => ({ value: String(y), label: String(y) }))} />
        <Select label="חודש" value={month ? String(month) : ''} onChange={(v) => setMonth(v ? Number(v) : null)} options={[{ value: '', label: 'כל השנה' }, ...MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))]} />
      </div>
      <Ready q={q} rows={8}>{(r) => <div data-stale={q.isPlaceholderData || undefined}><Body r={r} period={period} month={month} setMonth={setMonth} /></div>}</Ready>
    </div>
  );
}

function Body({ r, period, month, setMonth }: { r: Report; period: string; month: number | null; setMonth: (m: number | null) => void }) {
  const t = r.totals;
  const topMethod = Math.max(1, ...r.methods.map((m) => m.amount));
  const hours = Math.round((t.hours_min / 60) * 10) / 10;
  return (
    <>
      <div className="stats">
        <div><small>הכנסות, {period}</small><strong><Money v={t.received} /></strong><span>{month ? 'בחודש הקודם' : 'בשנה הקודמת'}: <Money v={t.prev_received} /></span></div>
        <div><small>שיעורים שהתקיימו</small><strong>{t.completed}</strong><span>{count(hours, 'שעה אחת', 'שעות')} · {t.missed} בוטלו או לא התקיימו</span></div>
        <div><small>תלמידים שלמדו</small><strong>{t.students}</strong><span>{count(r.students_active, 'תלמיד פעיל אחד', 'תלמידים פעילים')} ברשימה כרגע</span></div>
        <div data-alert={r.debt_total > 0 || undefined}><small>חובות פתוחים כרגע</small><strong><Money v={r.debt_total} /></strong><span>{r.debts.length ? fromStudents(r.debts.length) : 'הכול שולם'}</span></div>
      </div>

      <div className="two">
        <section className="card"><header><h2>הכנסות לפי חודש</h2><span className="hint">בשקלים, לפי תאריך התשלום · {r.year}</span></header>
          <MonthColumns label="הכנסות לפי חודש" rows={r.months as any} series={[{ key: 'received', label: 'התקבלו', color: 1 }]} format={(v) => <Money v={v} />} tick={shekels} selected={month} onSelect={setMonth} /></section>
        <section className="card"><header><h2>שיעורים לפי חודש</h2><span className="hint">{r.year}</span></header>
          <MonthColumns label="שיעורים לפי חודש" rows={r.months as any} series={[{ key: 'completed', label: 'התקיימו', color: 1 }, { key: 'missed', label: 'בוטלו או לא התקיימו', color: 2 }]} format={(v) => v} tick={String} selected={month} onSelect={setMonth} /></section>
      </div>
      {month && <p className="hint no-print">מוצגים נתוני {period}. <button className="link" onClick={() => setMonth(null)}>חזרה לכל השנה</button></p>}

      <details className="card table-wrap"><summary><h2>הנתונים בטבלה</h2><ChevronDown size={18} /></summary>
        <div className="scroll"><table><thead><tr><th>חודש</th><th>התקבלו</th><th>שווי השיעורים</th><th>התקיימו</th><th>לא התקיימו</th><th>תלמידים</th></tr></thead>
          <tbody>{r.months.map((m) => <tr key={m.month}><th scope="row">{MONTHS[m.month - 1]}</th><td><Money v={m.received} /></td><td><Money v={m.value} /></td><td>{m.completed}</td><td>{m.missed}</td><td>{m.students}</td></tr>)}</tbody></table></div>
      </details>

      <div className="two">
        <section className="card"><header><h2>לפי אמצעי תשלום</h2><span className="hint">{period}</span></header>
          {r.methods.length ? <ul className="hbars">{r.methods.map((m) => <li key={m.method}><span>{METHOD_LABEL[m.method]}<small>{count(m.count, 'תשלום אחד', 'תשלומים')}</small></span><i><b className="fill-1" style={{ width: `${(m.amount / topMethod) * 100}%` }} /></i><Money v={m.amount} /></li>)}</ul> : <p className="calm">לא נרשמו תשלומים בתקופה הזו.</p>}
        </section>
        <section className="card"><header><h2>חובות פתוחים</h2><span className="hint">נכון לעכשיו</span></header>
          {r.debts.length ? <ul className="rows">{r.debts.map((d) => <li key={d.student_id}><Link className="row-main" to={`/students/${d.student_id}`}><span><b>{d.student_name}</b><small>{count(d.lessons, 'שיעור אחד', 'שיעורים')}, מ־{fmtDate(d.since)}</small></span><Money v={d.debt} className="owed" /></Link></li>)}</ul> : <p className="calm">אין חובות פתוחים.</p>}
        </section>
      </div>

      <section className="card"><header><h2>תלמידים</h2><span className="hint">{period}</span></header>
        {r.students.length ? <div className="scroll"><table><thead><tr><th>תלמיד</th><th>שיעורים</th><th>שווי השיעורים</th><th>התקבלו</th></tr></thead>
          <tbody>{r.students.map((s) => <tr key={s.student_id}><th scope="row"><Link to={`/students/${s.student_id}`}>{s.student_name}</Link></th><td>{s.lessons}</td><td><Money v={s.value} /></td><td><Money v={s.received} /></td></tr>)}</tbody></table></div> : <p className="calm">אין נתונים בתקופה הזו.</p>}
      </section>
    </>
  );
}
