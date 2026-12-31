import { CalendarClock, Check, CircleX, FileText, MessageCircle, Pencil, RotateCcw, Trash2, UserX, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { count, money, parseMoney } from '../../../shared/text.ts';
import { addDays, fmtLong, fmtMin, fmtRelative, nowIn } from '../../../shared/time.ts';
import type { Lesson, LessonDetail, Method, Student } from '../../../shared/types.ts';
import { type ApiError, newRef, useApi, useMe, useSave } from '../api.ts';
import { SheetFrame, useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Area, Avatar, Button, Choice, Failed, Field, HomeworkTag, Input, Loading, MethodPicker, Money, MoneyInput, moneyText, PayTag, type Picked, StatusTag, StudentPicker, Switch, TimeInput } from '../ui.tsx';

const DURATIONS = [30, 45, 60, 90];
type Scope = 'one' | 'following';

const ScopeChoice = ({ n, value, onChange }: { n: number; value: Scope; onChange: (s: Scope) => void }) => (
  <Choice label="על אילו שיעורים" value={value} onChange={onChange} options={[{ value: 'one', label: 'רק השיעור הזה' }, { value: 'following', label: `גם ${count(n, 'השיעור הבא', 'הבאים')} בסדרה` }]} />
);

/** Loads the lesson a sheet is about, and shows the wait or the failure inside the sheet. */
function WithLesson({ id, title, children }: { id: string; title: string; children: (l: LessonDetail) => React.ReactNode }) {
  const q = useApi<LessonDetail>(`/api/lessons/${id}`);
  if (q.data) return <>{children(q.data)}</>;
  return <SheetFrame title={title}>{q.error ? <Failed message={q.error.message} retry={q.refetch} /> : <Loading />}</SheetFrame>;
}

/* ---------- add / edit ---------- */

export function LessonFormSheet({ id, student, date, min }: { id?: string; student?: string; date?: string; min?: number }) {
  const students = useApi<Student[]>('/api/students?show=all');
  if (id) return <WithLesson id={id} title="עריכת שיעור">{(l) => <LessonForm lesson={l} />}</WithLesson>;
  if (!students.data) return <SheetFrame title="שיעור חדש">{students.error ? <Failed message={students.error.message} retry={students.refetch} /> : <Loading />}</SheetFrame>;
  return <LessonForm start={{ student: students.data.find((s) => s.id === student), date, min }} />;
}

function LessonForm({ lesson, start }: { lesson?: LessonDetail; start?: { student?: Student; date?: string; min?: number } }) {
  const me = useMe();
  const { close } = useSheets();
  const [save, busy] = useSave();
  const now = nowIn(me.timezone);
  const s = start?.student;
  const [who, setWho] = useState<Picked>(lesson ? { id: lesson.student_id, name: lesson.student_name } : s ? { id: s.id, name: s.name } : null);
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(lesson?.date ?? start?.date ?? now.date);
  const [min, setMin] = useState(lesson?.start_min ?? start?.min ?? Math.min(Math.ceil((now.min + 1) / 30) * 30, 23 * 60));
  const [duration, setDuration] = useState(lesson?.duration ?? s?.duration ?? me.settings.default_duration);
  const [price, setPrice] = useState(moneyText(lesson?.price ?? s?.price ?? me.settings.default_price));
  const [repeat, setRepeat] = useState<0 | 1 | 2>(0);
  const [times, setTimes] = useState('10');
  const [scope, setScope] = useState<Scope>('one');
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const [clash, setClash] = useState<Lesson[] | null>(null);
  const custom = !DURATIONS.includes(duration);
  const err = (f: string) => (error?.field === f ? error.text : null);
  // A clash message is about the time it was shown for.
  useEffect(() => setClash(null), [date, min, duration, repeat, scope]);

  const submit = async (force = false) => {
    const amount = parseMoney(price);
    const n = Number(times);
    if (!who) return setError({ field: 'who', text: 'לאיזה תלמיד השיעור?' });
    if (!date) return setError({ field: 'date', text: 'חסר תאריך' });
    if (!(duration >= 5 && duration <= 720)) return setError({ field: 'duration', text: 'בין 5 דקות ל־12 שעות' });
    if (amount === null) return setError({ field: 'price', text: 'סכום לא תקין' });
    if (repeat && !(Number.isInteger(n) && n >= 2 && n <= 60)) return setError({ field: 'times', text: 'בין 2 ל־60 שיעורים' });
    setError(null);
    const onError = (e: ApiError) => (e.code === 'conflict' ? (setClash(e.data.conflicts), true) : false);
    const body = { date, start_min: min, duration, price: amount, force };
    if (lesson) {
      const out = await save('PATCH', `/api/lessons/${lesson.id}`, { ...body, student_id: 'id' in who ? who.id : undefined, scope }, onError);
      if (out) { toast(out.count > 1 ? `עודכנו ${out.count} שיעורים` : 'השיעור עודכן'); close(); }
      return;
    }
    const out = await save('POST', '/api/lessons', {
      ...body, ...('id' in who ? { student_id: who.id } : { new_student: { name: who.name, phone, subject } }),
      ...(repeat ? { repeat: { every: repeat, count: n } } : {}),
    }, onError);
    if (out) { toast(out.count > 1 ? `נקבעו ${out.count} שיעורים` : `השיעור נקבע ל${fmtRelative(date, now.date)}, ${fmtMin(min)}`); close(); }
  };

  return (
    <SheetFrame
      title={lesson ? 'עריכה והזזה' : 'שיעור חדש'} onSubmit={() => submit()}
      footer={clash
        ? <><Button kind="primary" busy={busy} onClick={() => submit(true)}>לשמור בכל זאת</Button><Button kind="ghost" onClick={() => setClash(null)}>שינוי השעה</Button></>
        : <Button kind="primary" type="submit" busy={busy}>{lesson ? 'שמירת השינויים' : 'קביעת השיעור'}</Button>}
    >
      {clash && (
        <div className="notice red" role="alert">
          <b>השעה תפוסה</b>
          {clash.map((c) => <span key={c.id}>{c.student_name} · {fmtRelative(c.date, now.date)}, {fmtMin(c.start_min)}–{fmtMin(c.start_min + c.duration)}</span>)}
        </div>
      )}
      <div className="field"><span className="label">תלמיד</span>
        <StudentPicker allowNew={!lesson} value={who} autoFocus={!who && !lesson} onPick={(p, st) => {
          setWho(p); setError(null);
          if (st && !lesson) { setPrice(moneyText(st.price)); setDuration(st.duration); }
        }} />
        {err('who') && <span className="error" role="alert">{err('who')}</span>}
      </div>
      {who && !('id' in who) && (
        <div className="row">
          <Field label="טלפון" half><Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} placeholder="לא חובה" /></Field>
          <Field label="מקצוע" half><Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} placeholder="לא חובה" /></Field>
        </div>
      )}
      <div className="row">
        <Field label="תאריך" half error={err('date')} hint={date && fmtRelative(date, now.date)}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
        <Field label="שעה" half><TimeInput value={min} onMin={setMin} /></Field>
      </div>
      <div className="field"><span className="label">משך בדקות</span>
        <div className="inline">
          <Choice wrap label="משך השיעור" value={custom ? null : duration} onChange={setDuration} options={DURATIONS.map((d) => ({ value: d, label: d }))} />
          <Input className="tiny" type="number" inputMode="numeric" min={5} max={720} step={5} aria-label="משך אחר בדקות" value={duration || ''} onChange={(e) => setDuration(Number(e.target.value))} />
        </div>
        {err('duration') && <span className="error" role="alert">{err('duration')}</span>}
      </div>
      <Field label="מחיר" error={err('price')}><MoneyInput value={price} onText={setPrice} /></Field>
      {lesson ? lesson.series_following > 0 && <ScopeChoice n={lesson.series_following} value={scope} onChange={setScope} /> : (
        <div className="field"><span className="label">חזרה</span>
          <Choice label="חזרה" value={repeat} onChange={(v) => setRepeat(v)} options={[{ value: 0, label: 'חד־פעמי' }, { value: 1, label: 'כל שבוע' }, { value: 2, label: 'כל שבועיים' }]} />
          {repeat > 0 && (
            <span className="inline"><Input className="tiny" type="number" inputMode="numeric" min={2} max={60} aria-label="מספר שיעורים" value={times} onChange={(e) => setTimes(e.target.value)} />
              <span className="hint">שיעורים{Number(times) >= 2 && Number(times) <= 60 && date ? `, עד ${fmtLong(addDays(date, (Number(times) - 1) * 7 * repeat))}` : ''}</span></span>
          )}
          {err('times') && <span className="error" role="alert">{err('times')}</span>}
        </div>
      )}
    </SheetFrame>
  );
}

/* ---------- lesson card ---------- */

const Part = ({ title, text }: { title: string; text: string }) => (text ? <div className="part"><h4>{title}</h4><p>{text}</p></div> : null);

export function LessonSheet({ id }: { id: string }) {
  return <WithLesson id={id} title="שיעור">{(l) => <LessonCard l={l} />}</WithLesson>;
}

function LessonCard({ l }: { l: LessonDetail }) {
  const me = useMe();
  const { open } = useSheets();
  const [save, busy] = useSave();
  const [paying, setPaying] = useState(false);
  const today = nowIn(me.timezone).date;
  const setStatus = async (status: Lesson['status'], text: string) => { if (await save('POST', `/api/lessons/${l.id}/status`, { status })) toast(text); };
  const pay = async (method: Method) => {
    const out = await save('POST', `/api/lessons/${l.id}/pay`, { method });
    if (out) { setPaying(false); toast(`נרשם תשלום של ${money(out.amount)}`); }
  };
  const unpay = async () => {
    const out = await save('POST', `/api/lessons/${l.id}/unpay`);
    if (out) toast(out.still_covered > 0 ? 'התשלום הוסר. השיעור עדיין מכוסה מתשלום כללי של התלמיד.' : 'השיעור סומן כלא שולם');
  };
  const done = l.status === 'completed';
  const missing = l.charge - l.paid;

  return (
    <SheetFrame
      title={l.student_name}
      sub={<>{fmtRelative(l.date, today)} · <bdi>{fmtMin(l.start_min)}–{fmtMin(l.start_min + l.duration)}</bdi>{l.subject && ` · ${l.subject}`}</>}
      footer={l.status === 'scheduled'
        ? <Button kind="finish" icon={<Check size={20} />} onClick={() => open({ k: 'finish', id: l.id })}>סיום שיעור ותיעוד</Button>
        : done
          ? <><Button kind="primary" icon={<MessageCircle size={18} />} onClick={() => open({ k: 'share', kind: 'summary', id: l.id })}>שיתוף סיכום</Button><Button icon={<FileText size={18} />} onClick={() => open({ k: 'finish', id: l.id })}>{l.documented_at ? 'עריכת התיעוד' : 'הוספת תיעוד'}</Button></>
          : <Button kind="primary" busy={busy} icon={<RotateCcw size={18} />} onClick={() => setStatus('scheduled', 'השיעור חזר ליומן')}>החזרה ליומן</Button>}
    >
      <div className="tags"><StatusTag l={l} /><PayTag l={l} />{l.status_reason && <span className="hint">{l.status_reason}</span>}</div>

      <section className="pay-box">
        <div><small>{l.charge ? 'מחיר השיעור' : 'חיוב'}</small><strong>{l.charge ? <Money v={l.charge} /> : 'ללא חיוב'}</strong></div>
        {l.charge > 0 && (missing > 0 ? (
          <Choice label="תשלום" value={paying} onChange={(v) => (v ? setPaying(true) : (setPaying(false), l.paid > 0 && l.payments.length > 0 && unpay()))} options={[{ value: false, label: 'לא שולם' }, { value: true, label: 'שולם' }]} />
        ) : (
          <Choice label="תשלום" value={true} onChange={(v) => { if (!v) l.payments.length ? unpay() : toast('השיעור מכוסה מתשלום כללי של התלמיד. אפשר לשנות אותו במסך התשלומים.', { bad: true }); }} options={[{ value: false, label: 'לא שולם' }, { value: true, label: 'שולם' }]} />
        ))}
        {paying && missing > 0 && (
          <div className="pay-how">
            <span className="hint">איך התקבלו {money(missing)}?</span>
            <MethodPicker value={null} onChange={pay} />
            <Button kind="ghost" small onClick={() => open({ k: 'payment-form', student: l.student_id, lesson: l.id })}>תשלום חלקי או תאריך אחר</Button>
          </div>
        )}
        {l.payments.length > 0 && (
          <ul className="mini">
            {l.payments.map((p) => <li key={p.id}><button onClick={() => open({ k: 'payment-form', id: p.id })}><Money v={p.amount} /><span>{fmtRelative(p.paid_on, today)}</span><Pencil size={14} /></button></li>)}
          </ul>
        )}
        {l.credit > 0 && missing > 0 && !l.billable && <span className="hint">לתלמיד יש יתרת זכות של {money(l.credit)}. היא תכסה את השיעור כשיתקיים.</span>}
      </section>

      {(l.learned || l.topics || l.improve || l.notes) && <section className="doc"><Part title="מה למדנו" text={l.learned} /><Part title="נושאים" text={l.topics} /><Part title="לשיפור" text={l.improve} /><Part title="הערות" text={l.notes} /></section>}
      {l.homework.map((h) => (
        <button key={h.id} className="line-btn" onClick={() => open({ k: 'homework-form', id: h.id })}>
          <span><b>שיעורי בית</b><small>{h.details}</small></span><HomeworkTag h={h} />
        </button>
      ))}

      <div className="actions">
        <Button small icon={<CalendarClock size={17} />} onClick={() => open({ k: 'lesson-form', id: l.id })}>עריכה והזזה</Button>
        {l.status === 'scheduled' && <>
          <Button small busy={busy} icon={<Check size={17} />} onClick={() => setStatus('completed', 'סומן שהשיעור התקיים')}>התקיים, בלי תיעוד</Button>
          <Button small icon={<UserX size={17} />} onClick={() => open({ k: 'missed', id: l.id, status: 'no_show' })}>לא התקיים</Button>
          <Button small icon={<CircleX size={17} />} onClick={() => open({ k: 'missed', id: l.id, status: 'cancelled' })}>ביטול שיעור</Button>
          <Button small icon={<MessageCircle size={17} />} onClick={() => open({ k: 'share', kind: 'lesson', id: l.id })}>תזכורת לתלמיד</Button>
        </>}
        {done && <>
          <Button small busy={busy} icon={<RotateCcw size={17} />} onClick={() => setStatus('scheduled', 'השיעור חזר למצב מתוכנן')}>החזרה למתוכנן</Button>
          <Button small icon={<UserX size={17} />} onClick={() => open({ k: 'missed', id: l.id, status: 'no_show' })}>לא התקיים</Button>
        </>}
        {l.payments.length === 0 && l.charge > 0 && !paying && missing > 0 && <Button small icon={<Wallet size={17} />} onClick={() => open({ k: 'payment-form', student: l.student_id, lesson: l.id })}>תשלום חלקי</Button>}
        <Button small kind="danger" icon={<Trash2 size={17} />} onClick={() => open({ k: 'delete-lesson', id: l.id })}>מחיקה</Button>
      </div>
      <Link className="to-student" to={`/students/${l.student_id}`}><Avatar name={l.student_name} />לתיק של {l.student_name}</Link>
    </SheetFrame>
  );
}

/* ---------- cancelled / did not take place ---------- */

export function MissedSheet({ id, status }: { id: string; status: 'cancelled' | 'no_show' }) {
  const title = status === 'cancelled' ? 'ביטול שיעור' : 'השיעור לא התקיים';
  return <WithLesson id={id} title={title}>{(l) => <Missed l={l} status={status} title={title} />}</WithLesson>;
}

function Missed({ l, status, title }: { l: LessonDetail; status: 'cancelled' | 'no_show'; title: string }) {
  const { close } = useSheets();
  const [save, busy] = useSave();
  const [charge, setCharge] = useState(false);
  const [reason, setReason] = useState('');
  const [scope, setScope] = useState<Scope>('one');
  const submit = async () => {
    const out = await save('POST', `/api/lessons/${l.id}/status`, { status, charge, reason, scope });
    if (out) { toast(out.count > 1 ? `בוטלו ${out.count} שיעורים` : status === 'cancelled' ? 'השיעור בוטל' : 'סומן שהשיעור לא התקיים'); close(); }
  };
  return (
    <SheetFrame title={title} sub={`${l.student_name} · ${fmtLong(l.date)}, ${fmtMin(l.start_min)}`} onSubmit={submit}
      footer={<><Button kind="primary" type="submit" busy={busy}>{status === 'cancelled' ? 'לבטל את השיעור' : 'שמירה'}</Button><Button kind="ghost" onClick={close}>חזרה</Button></>}>
      {status === 'cancelled' && l.series_following > 0 && <ScopeChoice n={l.series_following} value={scope} onChange={setScope} />}
      <Field label="סיבה" hint="לא חובה"><Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="למשל: מחלה, ביטול ברגע האחרון" /></Field>
      {l.price > 0 && <Switch checked={charge} onChange={setCharge} label="לחייב על השיעור בכל זאת" hint={charge ? `${money(l.price)} יתווספו לחוב של התלמיד` : 'כברירת מחדל אין חיוב'} />}
      {l.payments.length > 0 && !charge && <p className="notice">כבר נרשם תשלום על השיעור. הוא יישאר כיתרת זכות של התלמיד.</p>}
    </SheetFrame>
  );
}

export function DeleteLessonSheet({ id }: { id: string }) {
  return <WithLesson id={id} title="מחיקת שיעור">{(l) => <DeleteLesson l={l} />}</WithLesson>;
}
function DeleteLesson({ l }: { l: LessonDetail }) {
  const { close } = useSheets();
  const [save, busy] = useSave();
  const [scope, setScope] = useState<Scope>('one');
  const gone = useRef(false);
  const submit = async () => {
    const out = await save('DELETE', `/api/lessons/${l.id}?scope=${scope}`);
    // Two sheets close: this one, and the card of the lesson that no longer exists.
    if (out && !gone.current) { gone.current = true; toast(out.count > 1 ? `נמחקו ${out.count} שיעורים` : 'השיעור נמחק'); history.go(-2); }
  };
  return (
    <SheetFrame title="למחוק את השיעור?" sub={`${l.student_name} · ${fmtLong(l.date)}, ${fmtMin(l.start_min)}`} onSubmit={submit}
      footer={<><Button kind="danger" type="submit" busy={busy}>מחיקה</Button><Button kind="ghost" onClick={close}>חזרה</Button></>}>
      <p>השיעור והתיעוד שלו יימחקו לגמרי. אם השיעור פשוט לא יתקיים, עדיף לבטל אותו: כך הוא נשאר בהיסטוריה.</p>
      {l.payments.length > 0 && <p className="notice">התשלום שנרשם על השיעור ({money(l.payments.reduce((a, p) => a + p.amount, 0))}) יישאר, ויהפוך ליתרת זכות של התלמיד.</p>}
      {l.series_following > 0 && <ScopeChoice n={l.series_following} value={scope} onChange={setScope} />}
    </SheetFrame>
  );
}

/* ---------- סיום שיעור ותיעוד ---------- */

interface Draft { learned: string; topics: string; improve: string; notes: string; hw: boolean | null; details: string; due: string; pay: 'full' | 'partial' | 'no' | null; method: Method | null; amount: string; more: boolean; ref: string }
/** Unsaved text outlives an accidental close, until the page is reloaded. */
const drafts = new Map<string, Draft>();

export function FinishSheet({ id }: { id: string }) {
  return <WithLesson id={id} title="סיום שיעור ותיעוד">{(l) => <Finish l={l} />}</WithLesson>;
}

function Finish({ l }: { l: LessonDetail }) {
  const me = useMe();
  const { swap, close } = useSheets();
  const [save, busy] = useSave();
  const today = nowIn(me.timezone).date;
  const hw = l.homework[0];
  const nextWeek = addDays(l.date, 7);
  const [d, setD] = useState<Draft>(() => drafts.get(l.id) ?? {
    learned: l.learned, topics: l.topics, improve: l.improve, notes: l.notes,
    hw: hw ? true : l.documented_at ? false : null, details: hw?.details ?? '', due: hw ? (hw.due_on ?? '') : (l.next_lesson_date ?? nextWeek),
    pay: null, method: l.last_method, amount: '', more: !!(l.topics || l.improve || l.notes), ref: newRef(),
  });
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const set = (p: Partial<Draft>) => { setError(null); setD((o) => { const n = { ...o, ...p }; drafts.set(l.id, n); return n; }); };
  const err = (f: string) => (error?.field === f ? <span className="error" role="alert">{error.text}</span> : null);

  // Credit left on the student covers this lesson by itself once it is marked as held.
  const credit = l.billable ? 0 : l.credit;
  const missing = Math.max(0, l.price - l.paid - credit);
  const dueChips = [...(l.next_lesson_date ? [{ value: l.next_lesson_date, label: `לשיעור הבא (${fmtRelative(l.next_lesson_date, today)})` }] : []), ...(l.next_lesson_date !== nextWeek ? [{ value: nextWeek, label: 'בעוד שבוע' }] : []), { value: '', label: 'בלי תאריך' }];

  const submit = async () => {
    if (d.hw && !d.details.trim()) return setError({ field: 'details', text: 'מה שיעורי הבית?' });
    let payment = null;
    if (missing > 0 && (d.pay === 'full' || d.pay === 'partial')) {
      if (!d.method) return setError({ field: 'method', text: 'באיזו דרך שולם?' });
      if (d.pay === 'partial') {
        const amount = parseMoney(d.amount);
        if (!amount) return setError({ field: 'amount', text: 'כמה שולם?' });
        payment = { kind: 'partial', method: d.method, amount, client_ref: d.ref };
      } else payment = { kind: 'full', method: d.method };
    }
    const out = await save('POST', `/api/lessons/${l.id}/finish`, {
      learned: d.learned, topics: d.topics, improve: d.improve, notes: d.notes,
      homework: d.hw ? { details: d.details, due_on: d.due || null } : null, payment,
    });
    if (!out) return;
    drafts.delete(l.id);
    toast('הכול נשמר: יומן, תיק תלמיד ותשלומים');
    if (d.learned.trim() || d.hw) swap({ k: 'share', kind: 'summary', id: l.id, saved: true });
    else close();
  };

  return (
    <SheetFrame title="סיום שיעור ותיעוד" sub={`${l.student_name} · ${fmtRelative(l.date, today)}, ${fmtMin(l.start_min)}`} onSubmit={submit}
      footer={<Button kind="finish" type="submit" busy={busy} icon={<Check size={20} />}>שמירה</Button>}>
      <Field label="מה למדנו היום?"><Area data-autofocus value={d.learned} onChange={(e) => set({ learned: e.target.value })} placeholder="במשפט או שניים" /></Field>
      <div className="field"><span className="label">ניתנו שיעורי בית?</span>
        <Choice label="ניתנו שיעורי בית?" value={d.hw} onChange={(v) => set({ hw: v })} options={[{ value: true, label: 'כן' }, { value: false, label: 'לא' }]} />
      </div>
      {d.hw && (
        <div className="reveal">
          <Field label="מה שיעורי הבית?"><Area value={d.details} autoFocus={!d.details} onChange={(e) => set({ details: e.target.value })} /></Field>
          {err('details')}
          <div className="field"><span className="label">להגשה</span>
            <div className="inline"><Choice wrap label="תאריך הגשה" value={d.due} onChange={(v) => set({ due: v })} options={dueChips} /><Input type="date" className="date" aria-label="תאריך הגשה אחר" value={d.due} onChange={(e) => set({ due: e.target.value })} /></div>
            {d.due && !dueChips.some((c) => c.value === d.due) && <span className="hint">{fmtRelative(d.due, today)}</span>}
          </div>
        </div>
      )}
      {l.price === 0 ? null : missing === 0 ? (
        <p className="notice green">{l.paid < l.price ? `השיעור מכוסה מיתרת הזכות של התלמיד (${money(l.credit)}).` : `התשלום על השיעור כבר נרשם (${money(l.price)}).`}</p>
      ) : (
        <div className="field"><span className="label">התשלום התקבל?</span>
          <Choice label="התשלום התקבל?" value={d.pay} onChange={(v) => set({ pay: v })} options={[{ value: 'full', label: `כן, ${money(missing)}` }, { value: 'partial', label: 'חלקי' }, { value: 'no', label: 'עוד לא' }]} />
        </div>
      )}
      {missing > 0 && (d.pay === 'full' || d.pay === 'partial') && (
        <div className="reveal">
          {d.pay === 'partial' && <Field label="כמה שולם?"><MoneyInput autoFocus value={d.amount} onText={(v) => set({ amount: v })} /></Field>}
          {err('amount')}
          <div className="field"><span className="label">באיזו דרך שולם?</span><MethodPicker value={d.method} onChange={(m) => set({ method: m })} /></div>
          {err('method')}
        </div>
      )}
      {d.more ? (
        <div className="reveal">
          <Field label="אילו נושאים עברנו?"><Area value={d.topics} onChange={(e) => set({ topics: e.target.value })} /></Field>
          <Field label="מה צריך לשפר?"><Area value={d.improve} onChange={(e) => set({ improve: e.target.value })} /></Field>
          <Field label="הערות נוספות" hint="לא נכנסות לסיכום שנשלח לתלמיד, אלא אם בוחרים בכך"><Area value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
        </div>
      ) : <Button kind="ghost" small onClick={() => set({ more: true })}>+ נושאים, מה לשפר והערות</Button>}
    </SheetFrame>
  );
}
