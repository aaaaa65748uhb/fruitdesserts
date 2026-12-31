import { CalendarSearch, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { type CSSProperties, type PointerEvent as Ptr, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { count, money, STATUS_LABEL } from '../../../shared/text.ts';
import { addDays, addMonths, DAYS, DAYS_SHORT, endOfMonth, fmtDate, fmtDayMonth, fmtLong, fmtMin, fmtRelative, MONTHS, nowIn, startOfMonth, startOfWeek, weekday } from '../../../shared/time.ts';
import { LESSON_STATUSES, type Lesson, type LessonStatus } from '../../../shared/types.ts';
import { api, client, useApi, useMe } from '../api.ts';
import { useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Button, Choice, Empty, Failed, Full, Loading, Money, PayTag, Ready, SearchInput, Select, StatusTag, useDebounced } from '../ui.tsx';

type View = 'day' | 'week' | 'month' | 'list';
function byKey<T>(list: T[], key: (x: T) => string) {
  const out = new Map<string, T[]>();
  for (const x of list) { const k = key(x), at = out.get(k); if (at) at.push(x); else out.set(k, [x]); }
  return out;
}
const off = (l: Lesson) => l.status === 'cancelled' || l.status === 'no_show';

function rangeTitle(view: View, date: string): string {
  if (view === 'day') return fmtLong(date);
  if (view === 'week') {
    const a = startOfWeek(date), b = addDays(a, 6);
    return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}–${fmtDayMonth(b)} ${b.slice(0, 4)}` : `${fmtDayMonth(a)} – ${fmtDayMonth(b)}`;
  }
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}

export default function Calendar() {
  const me = useMe();
  const { open } = useSheets();
  const [params, setParams] = useSearchParams();
  const today = nowIn(me.timezone).date;
  const raw = params.get('date');
  const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : today;
  const view = (['day', 'week', 'month', 'list'] as const).find((v) => v === params.get('view')) ?? (matchMedia('(min-width: 860px)').matches ? 'week' : 'day');
  const go = (p: { view?: View; date?: string }) => setParams({ view: p.view ?? view, date: p.date ?? date }, { replace: true });
  const step = (n: number) => go({ date: view === 'day' ? addDays(date, n) : view === 'week' ? addDays(date, 7 * n) : addMonths(date, n) });

  const from = view === 'day' ? startOfWeek(date) : view === 'week' ? startOfWeek(date) : startOfWeek(startOfMonth(date));
  const to = view === 'month' ? addDays(startOfWeek(endOfMonth(date)), 6) : addDays(from, 6);
  const q = useApi<Lesson[]>(view === 'list' ? null : `/api/lessons?from=${from}&to=${to}`, true);

  return (
    <div className="calendar">
      <div className="page-head">
        <h1>{view === 'list' ? 'כל השיעורים' : rangeTitle(view, date)}</h1>
        <div className="cal-tools">
          {view !== 'list' && <div className="stepper">
            <button className="icon-btn" aria-label="הקודם" onClick={() => step(-1)}><ChevronRight size={20} /></button>
            <Button small onClick={() => go({ date: today })} disabled={date === today}>היום</Button>
            <button className="icon-btn" aria-label="הבא" onClick={() => step(1)}><ChevronLeft size={20} /></button>
          </div>}
          <Choice label="תצוגה" value={view} onChange={(v) => go({ view: v })} options={[{ value: 'day', label: 'יום' }, { value: 'week', label: 'שבוע' }, { value: 'month', label: 'חודש' }, { value: 'list', label: 'רשימה' }]} />
          <Button className="wide-only" kind="primary" icon={<Plus size={18} />} onClick={() => open({ k: 'lesson-form', date: date < today ? today : date })}>שיעור</Button>
        </div>
      </div>
      {view === 'list' ? <List today={today} /> : q.data ? (
        <div className="cal-body" data-stale={q.isPlaceholderData || undefined}>
          {view === 'day' && <WeekStrip date={date} today={today} lessons={q.data} onPick={(d) => go({ date: d })} />}
          {view === 'month' ? <Month date={date} today={today} from={from} to={to} lessons={q.data} onDay={(d) => go({ view: 'day', date: d })} />
            : <Grid days={view === 'day' ? [date] : Array.from({ length: 7 }, (_, i) => addDays(from, i))} today={today} lessons={q.data} onDay={(d) => go({ view: 'day', date: d })} listKey={`/api/lessons?from=${from}&to=${to}`} />}
        </div>
      ) : q.error ? <Failed message={q.error.message} retry={q.refetch} /> : <Loading rows={8} />}
    </div>
  );
}

function WeekStrip({ date, today, lessons, onPick }: { date: string; today: string; lessons: Lesson[]; onPick: (d: string) => void }) {
  const from = startOfWeek(date);
  return (
    <div className="strip">{Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
      const n = lessons.filter((l) => l.date === d && !off(l)).length;
      return <button key={d} aria-pressed={d === date} data-today={d === today || undefined} aria-label={`${fmtLong(d)}, ${n ? count(n, 'שיעור אחד', 'שיעורים') : 'אין שיעורים'}`} onClick={() => onPick(d)}><small>{DAYS_SHORT[weekday(d)]}</small><b>{Number(d.slice(8))}</b><i>{n > 0 && '•'.repeat(Math.min(n, 3))}</i></button>;
    })}</div>
  );
}

/** Lessons that overlap share the width of the column. */
function lanes(list: Lesson[]) {
  const out = new Map<string, { lane: number; of: number }>();
  let group: Lesson[] = [], ends: number[] = [], until = -1;
  const flush = () => { for (const l of group) out.get(l.id)!.of = ends.length; group = []; ends = []; };
  for (const l of [...list].sort((a, b) => a.start_min - b.start_min || b.duration - a.duration)) {
    if (l.start_min >= until) flush();
    let lane = ends.findIndex((e) => e <= l.start_min);
    if (lane < 0) lane = ends.length;
    ends[lane] = l.start_min + l.duration;
    until = Math.max(until, l.start_min + l.duration);
    group.push(l);
    out.set(l.id, { lane, of: 1 });
  }
  flush();
  return out;
}

function Grid({ days, today, lessons, onDay, listKey }: { days: string[]; today: string; lessons: Lesson[]; onDay: (d: string) => void; listKey: string }) {
  const me = useMe();
  const { open } = useSheets();
  const cols = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; day: number; min: number } | null>(null);
  const dragged = useRef(false);
  const [now, setNow] = useState(() => nowIn(me.timezone));
  useEffect(() => { const t = setInterval(() => setNow(nowIn(me.timezone)), 30_000); return () => clearInterval(t); }, [me.timezone]);

  const shown = lessons.filter((l) => days.includes(l.date));
  const first = Math.max(0, Math.min(8, ...shown.map((l) => Math.floor(l.start_min / 60))));
  const last = Math.min(24, Math.max(21, ...shown.map((l) => Math.ceil((l.start_min + l.duration) / 60))));
  // One day on a phone is drawn a little denser, so an afternoon of lessons fits the screen.
  const HOUR = days.length === 1 && matchMedia('(max-width: 640px)').matches ? 48 : 60;
  const y = (min: number) => ((min - first * 60) / 60) * HOUR;

  const move = async (l: Lesson, date: string, start_min: number, force = false) => {
    if (date === l.date && start_min === l.start_min) return;
    client.setQueryData<Lesson[]>([listKey], (old) => old?.map((x) => (x.id === l.id ? { ...x, date, start_min } : x)));
    try {
      await api('PATCH', `/api/lessons/${l.id}`, { date, start_min, force });
      toast(`השיעור עם ${l.student_name} עבר ל${fmtRelative(date, today)}, ${fmtMin(start_min)}`, { action: { label: 'ביטול', run: () => void move({ ...l, date, start_min }, l.date, l.start_min, true) } });
    } catch (e: any) {
      toast(e.message, { bad: true, ...(e.code === 'conflict' ? { action: { label: 'להזיז בכל זאת', run: () => void move(l, date, start_min, true) } } : {}) });
    }
    void client.invalidateQueries();
  };

  /** Drag with a mouse to move a lesson. On touch screens, dragging scrolls and "עריכה והזזה" moves. */
  const grab = (e: Ptr<HTMLButtonElement>, l: Lesson) => {
    dragged.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, width = cols.current!.clientWidth / days.length, day0 = days.indexOf(l.date);
    let to: { day: number; min: number } | null = null;
    const onMove = (m: PointerEvent) => {
      if (!to && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      if (!to) el.setPointerCapture(m.pointerId);
      dragged.current = true;
      // Right to left: the next day is on the left.
      const day = Math.max(0, Math.min(days.length - 1, day0 - Math.round((m.clientX - x0) / width)));
      const min = Math.max(first * 60, Math.min(last * 60 - l.duration, 1435, l.start_min + Math.round(((m.clientY - y0) / HOUR) * 4) * 15));
      to = { day, min };
      setDrag({ id: l.id, ...to });
    };
    const stop = (commit: boolean) => () => {
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel);
      setDrag(null);
      if (commit && to) void move(l, days[to.day]!, to.min);
    };
    const up = stop(true), cancel = stop(false);
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
  };

  return (
    <div className="grid" data-days={days.length}>
      {days.length > 1 && <div className="grid-head"><span />{days.map((d) => <button key={d} data-today={d === today || undefined} onClick={() => onDay(d)}><small><span className="long">{DAYS[weekday(d)]}</span><span className="short">{DAYS_SHORT[weekday(d)]}</span></small><b>{Number(d.slice(8))}</b></button>)}</div>}
      <div className="grid-body" style={{ height: (last - first) * HOUR, '--hour': `${HOUR}px` } as CSSProperties}>
        <div className="hours" aria-hidden="true">{Array.from({ length: last - first }, (_, i) => <span key={i} style={{ top: i * HOUR }}>{fmtMin((first + i) * 60)}</span>)}</div>
        <div className="cols" ref={cols}>
          {days.map((d, di) => {
            const list = shown.filter((l) => l.date === d);
            const place = lanes(list);
            return (
              <div key={d} className="col" data-today={d === today || undefined}
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const min = first * 60 + Math.floor((e.nativeEvent.offsetY / HOUR) * 2) * 30;
                  open({ k: 'lesson-form', date: d, min: Math.min(min, 1410) });
                }}>
                {d === now.date && now.min >= first * 60 && now.min <= last * 60 && <i className="now" style={{ top: y(now.min) }} />}
                {list.map((l) => {
                  const p = place.get(l.id)!, at = drag?.id === l.id ? drag : null, start = at?.min ?? l.start_min;
                  return (
                    <button key={l.id} className="block" data-status={l.status} data-drag={at ? true : undefined} data-short={l.duration < 45 || undefined}
                      style={{ top: y(start) + 1, height: Math.max(22, (l.duration / 60) * HOUR - 3), insetInlineStart: `calc(${((at ? 0 : p.lane) / (at ? 1 : p.of)) * 100}% + ${at ? (at.day - di) * 100 : 0}% + 2px)`, width: `calc(${100 / (at ? 1 : p.of)}% - 5px)` }}
                      aria-label={`${l.student_name}, ${fmtLong(l.date)}, ${fmtMin(l.start_min)} עד ${fmtMin(l.start_min + l.duration)}, ${STATUS_LABEL[l.status]}${l.billable && l.paid < l.charge ? ', לא שולם' : ''}`}
                      onPointerDown={(e) => grab(e, l)} onClick={() => { if (dragged.current) { dragged.current = false; return; } open({ k: 'lesson', id: l.id }); }}>
                      <b>{l.student_name}</b><small><bdi>{fmtMin(start)}{days.length === 1 && `–${fmtMin(start + l.duration)}`}</bdi>{days.length === 1 && l.subject && ` · ${l.subject}`}</small>
                      {l.billable && l.paid < l.charge && <i className="unpaid" title="לא שולם" />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {!shown.length && <p className="grid-hint">לחיצה על שעה ביומן פותחת שיעור חדש.</p>}
    </div>
  );
}

function Month({ date, today, from, to, lessons, onDay }: { date: string; today: string; from: string; to: string; lessons: Lesson[]; onDay: (d: string) => void }) {
  const { open } = useSheets();
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const by = useMemo(() => byKey(lessons, (l) => l.date), [lessons]);
  return (
    <div className="month">
      <div className="month-head">{DAYS.map((d, i) => <span key={d}><span className="long">{d}</span><span className="short">{DAYS_SHORT[i]}</span></span>)}</div>
      <div className="month-body">{days.map((d) => {
        const list = by.get(d) ?? [], live = list.filter((l) => !off(l)).length;
        return (
          <div key={d} className="cell" data-out={d.slice(0, 7) !== date.slice(0, 7) || undefined} data-today={d === today || undefined}>
            <button className="cell-day" onClick={() => onDay(d)} aria-label={`${fmtLong(d)}, ${live ? count(live, 'שיעור אחד', 'שיעורים') : 'אין שיעורים'}`}><b>{Number(d.slice(8))}</b>{live > 0 && <i>{live}</i>}</button>
            {list.slice(0, list.length > 4 ? 3 : 4).map((l) => <button key={l.id} className="chip" data-status={l.status} onClick={() => open({ k: 'lesson', id: l.id })}><time>{fmtMin(l.start_min)}</time><span>{l.student_name}</span></button>)}
            {list.length > 4 && <button className="chip more" onClick={() => onDay(d)}>עוד {list.length - 3}</button>}
          </div>
        );
      })}</div>
    </div>
  );
}

type Range = 'next' | 'past' | 'month' | 'all';
function List({ today }: { today: string }) {
  const { open } = useSheets();
  const [params] = useSearchParams();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<LessonStatus | 'any'>((params.get('status') as LessonStatus) ?? 'any');
  const [pay, setPay] = useState<'any' | 'open' | 'paid'>('any');
  const [range, setRange] = useState<Range>((params.get('range') as Range) ?? 'next');
  const q = useDebounced(text);
  const u = new URLSearchParams();
  if (q.trim()) u.set('q', q.trim());
  if (status !== 'any') u.set('status', status);
  if (pay !== 'any') u.set('pay', pay);
  if (range === 'next') u.set('from', today);
  if (range === 'past') u.set('to', today);
  if (range === 'past' || range === 'all') u.set('order', 'desc');
  if (range === 'month') { u.set('from', startOfMonth(today)); u.set('to', endOfMonth(today)); }
  const res = useApi<Lesson[]>(`/api/lessons?${u}`, true);
  return (
    <>
      <div className="filters">
        <SearchInput value={text} onChange={setText} placeholder="תלמיד או תוכן השיעור" />
        <Select label="תקופה" value={range} onChange={setRange} options={[{ value: 'next', label: 'מהיום והלאה' }, { value: 'past', label: 'עד היום' }, { value: 'month', label: 'החודש' }, { value: 'all', label: 'כל התאריכים' }]} />
        <Select label="סטטוס" value={status} onChange={setStatus} options={[{ value: 'any', label: 'כל הסטטוסים' }, ...LESSON_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />
        <Select label="תשלום" value={pay} onChange={setPay} options={[{ value: 'any', label: 'כל התשלומים' }, { value: 'open', label: 'עוד לא שולם' }, { value: 'paid', label: 'שולם' }]} />
      </div>
      <Ready q={res} rows={8}>{(list) => {
        if (!list.length) return <Empty icon={<CalendarSearch size={28} />} title="אין שיעורים שמתאימים לסינון" />;
        const days = [...byKey(list, (l) => l.date)];
        const live = list.filter((l) => !off(l));
        return <>
          <Full n={list.length} /><p className="hint">{count(live.length, 'שיעור אחד', 'שיעורים')} · <Money v={live.reduce((a, l) => a + l.price, 0)} /></p>
          {days.map(([d, items]) => (
            <section key={d} className="page by-day"><header><h2>{fmtRelative(d, today)}</h2><span className="hint">{fmtDate(d)}</span></header>
              <ol>{items.map((l) => (
                <li key={l.id} data-off={off(l) || undefined}><button className="line" onClick={() => open({ k: 'lesson', id: l.id })}><time>{fmtMin(l.start_min)}</time>
                  <span><b>{l.student_name}</b><small>{l.learned || [l.subject, `${l.duration} דק׳`, money(l.price)].filter(Boolean).join(' · ')}</small></span><span className="tags"><StatusTag l={l} /><PayTag l={l} /></span></button></li>
              ))}</ol></section>
          ))}
        </>;
      }}</Ready>
    </>
  );
}
