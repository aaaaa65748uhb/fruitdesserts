import { Copy, MessageCircle, Share2, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { homeworkReminder, lessonReminder, lessonSummary, money, parseMoney, paymentReminder, STATUS_LABEL, type SummaryParts, whatsappPhone, whatsappUrl } from '../../../shared/text.ts';
import { addDays, fmtLong, fmtMin, fmtRelative, nowIn } from '../../../shared/time.ts';
import type { Homework, HomeworkStatus, LessonDetail, Method, Payment, Student, StudentDetail } from '../../../shared/types.ts';
import { newRef, useApi, useMe, useSave } from '../api.ts';
import { SheetFrame, useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Area, Button, Choice, Failed, Field, Input, Loading, MethodPicker, MoneyInput, moneyText, type Picked, Select, StudentPicker, Switch } from '../ui.tsx';

function Load<T>({ url, title, children }: { url: string; title: string; children: (d: T) => React.ReactNode }) {
  const q = useApi<T>(url);
  // A row deleted from its own form stays drawn while the form closes.
  const last = useRef(q.data);
  if (q.data && !(Array.isArray(q.data) && !q.data.length && last.current)) last.current = q.data;
  if (last.current) return <>{children(last.current)}</>;
  return <SheetFrame title={title}>{q.error ? <Failed message={q.error.message} retry={q.refetch} /> : <Loading />}</SheetFrame>;
}

/* ---------- student ---------- */

export const StudentFormSheet = ({ id }: { id?: string }) => (id
  ? <Load<StudentDetail> url={`/api/students/${id}`} title="עריכת תלמיד">{(s) => <StudentForm s={s} />}</Load>
  : <StudentForm />);

function StudentForm({ s }: { s?: StudentDetail }) {
  const me = useMe();
  const { close } = useSheets();
  const navigate = useNavigate();
  const [save, busy] = useSave();
  const { data: all = [] } = useApi<Student[]>('/api/students?show=all');
  const subjects = useMemo(() => [...new Set(all.map((x) => x.subject).filter(Boolean))], [all]);
  const [f, setF] = useState({
    name: s?.name ?? '', phone: s?.phone ?? '', email: s?.email ?? '', subject: s?.subject ?? '',
    price: moneyText(s?.price ?? me.settings.default_price), duration: String(s?.duration ?? me.settings.default_duration), notes: s?.notes ?? '',
  });
  const [apply, setApply] = useState(true);
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const set = (k: keyof typeof f) => (v: string) => { setError(null); setF((o) => ({ ...o, [k]: v })); };
  const err = (k: string) => (error?.field === k ? error.text : null);
  const price = parseMoney(f.price);
  const future = s?.lessons.filter((l) => l.status === 'scheduled').length ?? 0;
  const priceChanged = !!s && price !== null && price !== s.price && future > 0;

  const submit = async () => {
    if (!f.name.trim()) return setError({ field: 'name', text: 'איך קוראים לתלמיד?' });
    if (price === null) return setError({ field: 'price', text: 'סכום לא תקין' });
    const body = { ...f, price, duration: Number(f.duration), ...(priceChanged ? { apply_price: apply } : {}) };
    const out = await save(s ? 'PATCH' : 'POST', s ? `/api/students/${s.id}` : '/api/students', body, (e) => {
      if (!e.data?.field) return false;
      setError({ field: e.data.field, text: e.message });
      return true;
    });
    if (!out) return;
    toast(s ? 'הפרטים עודכנו' : `${f.name.trim()} נוסף לרשימת התלמידים`);
    if (s) close(); else navigate(`/students/${out.id}`, { replace: true });
  };
  return (
    <SheetFrame title={s ? 'עריכת פרטים' : 'תלמיד חדש'} onSubmit={submit} footer={<Button kind="primary" type="submit" busy={busy}>{s ? 'שמירת השינויים' : 'הוספת התלמיד'}</Button>}>
      <Field label="שם מלא" error={err('name')}><Input data-autofocus={!s || undefined} value={f.name} maxLength={120} autoComplete="off" onChange={(e) => set('name')(e.target.value)} /></Field>
      <div className="row">
        <Field label="טלפון" half hint="למספר הזה יישלחו הודעות וואטסאפ" error={err('phone')}><Input type="tel" dir="ltr" value={f.phone} maxLength={30} onChange={(e) => set('phone')(e.target.value)} /></Field>
        <Field label="אימייל" half error={err('email')}><Input type="email" dir="ltr" value={f.email} maxLength={200} onChange={(e) => set('email')(e.target.value)} /></Field>
      </div>
      <Field label="מקצוע לימוד"><Input list="subjects" value={f.subject} maxLength={200} onChange={(e) => set('subject')(e.target.value)} /></Field>
      <datalist id="subjects">{subjects.map((x) => <option key={x} value={x} />)}</datalist>
      <div className="row">
        <Field label="מחיר לשיעור" half error={err('price')}><MoneyInput value={f.price} onText={set('price')} /></Field>
        <Field label="משך רגיל בדקות" half error={err('duration')}><Input type="number" inputMode="numeric" min={5} max={720} step={5} value={f.duration} onChange={(e) => set('duration')(e.target.value)} /></Field>
      </div>
      {priceChanged && <Switch checked={apply} onChange={setApply} label={`לעדכן גם ${future === 1 ? 'את השיעור שכבר נקבע' : `${future} שיעורים שכבר נקבעו`}`} hint="שיעורים שכבר התקיימו לא ישתנו" />}
      <Field label="הערות"><Area value={f.notes} onChange={(e) => set('notes')(e.target.value)} placeholder="כיתה, מטרות, דברים שחשוב לזכור" /></Field>
    </SheetFrame>
  );
}

export const DeleteStudentSheet = ({ id }: { id: string }) => <Load<StudentDetail> url={`/api/students/${id}`} title="מחיקת תלמיד">{(s) => <DeleteStudent s={s} />}</Load>;
function DeleteStudent({ s }: { s: StudentDetail }) {
  const { close } = useSheets();
  const navigate = useNavigate();
  const [save, busy] = useSave();
  const [typed, setTyped] = useState('');
  const has = s.lessons.length + s.payments.length > 0;
  const paid = s.payments.reduce((a, p) => a + p.amount, 0);
  const archive = async () => { if (await save('PATCH', `/api/students/${s.id}`, { archived: true })) { toast(`${s.name} עבר לארכיון`); close(); } };
  const remove = async () => { if (await save('DELETE', `/api/students/${s.id}`)) { toast('התלמיד נמחק'); navigate('/students', { replace: true }); } };
  return (
    <SheetFrame title={`למחוק את ${s.name}?`} onSubmit={remove}
      footer={<><Button kind="danger" type="submit" busy={busy} disabled={has && typed.trim() !== s.name}>מחיקה לצמיתות</Button>{!s.archived && <Button kind="primary" busy={busy} onClick={archive}>העברה לארכיון</Button>}</>}>
      {has ? <>
        <p>יימחקו גם {s.lessons.length} שיעורים, {s.homework.length} משימות ותשלומים בסך {money(paid)}. ההכנסות בדוחות יקטנו בהתאם.</p>
        {!s.archived && <p className="notice">בארכיון התלמיד לא מופיע ברשימות, וההיסטוריה נשמרת.</p>}
        <Field label={`כדי למחוק, יש להקליד: ${s.name}`}><Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field>
      </> : <p>אין לתלמיד שיעורים או תשלומים.</p>}
    </SheetFrame>
  );
}

/* ---------- payment ---------- */

export function PaymentFormSheet({ id, student, lesson }: { id?: string; student?: string; lesson?: string }) {
  if (id) return <Load<Payment[]> url={`/api/payments?id=${id}`} title="תשלום">{([p]) => { return p ? <EditPayment p={p} /> : <SheetFrame title="התשלום לא נמצא"><p>ייתכן שהתשלום נמחק.</p></SheetFrame>; }}</Load>;
  return <Load<Student[]> url="/api/students?show=all" title="רישום תשלום">{(all) => <NewPayment start={all.find((s) => s.id === student)} lesson={lesson} />}</Load>;
}

function EditPayment({ p }: { p: Payment }) {
  const today = nowIn(useMe().timezone).date;
  const { close } = useSheets();
  const [save, busy] = useSave();
  const [amount, setAmount] = useState(moneyText(p.amount));
  const [method, setMethod] = useState<Method>(p.method);
  const [date, setDate] = useState(p.paid_on);
  const [note, setNote] = useState(p.note);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const submit = async () => {
    const v = parseMoney(amount);
    if (!v) return setError('סכום לא תקין');
    if (await save('PATCH', `/api/payments/${p.id}`, { amount: v, method, paid_on: date, note })) { toast('התשלום עודכן'); close(); }
  };
  const remove = async () => {
    if (!sure) return setSure(true);
    if (await save('DELETE', `/api/payments/${p.id}`)) { toast('התשלום נמחק'); close(); }
  };
  return (
    <SheetFrame title="עריכת תשלום" sub={`${p.student_name}${p.lesson_date ? ` · עבור השיעור ב${fmtLong(p.lesson_date)}` : ''}`} onSubmit={submit}
      footer={<><Button kind="primary" type="submit" busy={busy}>שמירת השינויים</Button><Button kind="danger" busy={busy} icon={<Trash2 size={17} />} onClick={remove}>{sure ? 'ללחוץ שוב למחיקה' : 'מחיקה'}</Button></>}>
      <Field label="סכום" error={error}><MoneyInput value={amount} onText={(v) => { setError(null); setAmount(v); }} /></Field>
      <div className="field"><span className="label">אמצעי תשלום</span><MethodPicker value={method} onChange={setMethod} /></div>
      <Field label="התקבל בתאריך" hint={fmtRelative(date, today)}><Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      <Field label="הערה"><Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field>
    </SheetFrame>
  );
}

function NewPayment({ start, lesson }: { start?: Student; lesson?: string }) {
  const me = useMe();
  const { close } = useSheets();
  const [save, busy] = useSave();
  const [who, setWho] = useState<Picked>(start ? { id: start.id, name: start.name } : null);
  const id = who && 'id' in who ? who.id : null;
  const { data: s } = useApi<StudentDetail>(id ? `/api/students/${id}` : null);
  const [amount, setAmount] = useState('');
  const [picked, setMethod] = useState<Method | null>(null);
  const today = nowIn(me.timezone).date;
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [target, setTarget] = useState(lesson ?? '');
  const [ref] = useState(newRef);
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const err = (k: string) => (error?.field === k ? error.text : null);
  const method = picked ?? s?.last_method ?? null;
  const open = s?.lessons.filter((l) => l.charge > l.paid && (l.billable || l.id === lesson)).reverse() ?? [];
  const one = open.find((l) => l.id === target);
  const chips = one ? [{ value: moneyText(one.charge - one.paid), label: `כל השיעור · ${money(one.charge - one.paid)}` }]
    : s ? [...(s.debt ? [{ value: moneyText(s.debt), label: `כל החוב · ${money(s.debt)}` }] : []), ...(s.price && s.price !== s.debt ? [{ value: moneyText(s.price), label: `שיעור אחד · ${money(s.price)}` }] : [])] : [];
  const submit = async () => {
    const v = parseMoney(amount);
    if (!id) return setError({ field: 'who', text: 'ממי התקבל התשלום?' });
    if (!v) return setError({ field: 'amount', text: 'כמה התקבל?' });
    if (!method) return setError({ field: 'method', text: 'באיזו דרך שולם?' });
    if (await save('POST', '/api/payments', { student_id: id, lesson_id: target || null, amount: v, method, paid_on: date, note, client_ref: ref })) { toast(`נרשם תשלום של ${money(v)} מ${who!.name}`); close(); }
  };
  return (
    <SheetFrame title="רישום תשלום" sub="Lessonly מתעדת את התשלום ולא גובה אותו" onSubmit={submit} footer={<Button kind="primary" type="submit" busy={busy}>רישום התשלום</Button>}>
      <div className="field"><span className="label">תלמיד</span><StudentPicker value={who} autoFocus={!who} onPick={(p) => { setWho(p); setTarget(''); setError(null); }} />{err('who') && <span className="error" role="alert">{err('who')}</span>}</div>
      <Field label="סכום" error={err('amount')}><MoneyInput value={amount} data-autofocus={!!who || undefined} onText={(v) => { setError(null); setAmount(v); }} /></Field>
      {chips.length > 0 && <Choice wrap label="סכומים מוצעים" value={amount} onChange={(v) => { setError(null); setAmount(v); }} options={chips} />}
      <div className="field"><span className="label">אמצעי תשלום</span><MethodPicker value={method} onChange={(m) => { setError(null); setMethod(m); }} />{err('method') && <span className="error" role="alert">{err('method')}</span>}</div>
      <Field label="התקבל בתאריך" hint={fmtRelative(date, today)}><Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      {open.length > 0 && (
        <Field label="עבור"><Select label="עבור" value={target} onChange={setTarget} options={[{ value: '', label: 'השיעורים הפתוחים, מהישן לחדש' }, ...open.map((l) => ({ value: l.id, label: `${fmtLong(l.date)}, ${fmtMin(l.start_min)} – ${money(l.charge - l.paid)}` }))]} /></Field>
      )}
      <Field label="הערה"><Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="לא חובה" /></Field>
    </SheetFrame>
  );
}

/* ---------- homework ---------- */

export function HomeworkFormSheet({ id, student, lesson, review }: { id?: string; student?: string; lesson?: string; review?: boolean }) {
  if (id) return <Load<Homework[]> url={`/api/homework?id=${id}`} title="שיעורי בית">{([h]) => { return h ? <HomeworkForm h={h} review={review} /> : <SheetFrame title="המשימה לא נמצאה"><p>ייתכן שהמשימה נמחקה.</p></SheetFrame>; }}</Load>;
  return <Load<Student[]> url="/api/students?show=all" title="שיעורי בית">{(all) => <HomeworkForm start={all.find((s) => s.id === student)} lesson={lesson} />}</Load>;
}

function HomeworkForm({ h, start, lesson, review }: { h?: Homework; start?: Student; lesson?: string; review?: boolean }) {
  const me = useMe();
  const { close, open } = useSheets();
  const [save, busy] = useSave();
  const today = nowIn(me.timezone).date;
  const [who, setWho] = useState<Picked>(h ? { id: h.student_id, name: h.student_name } : start ? { id: start.id, name: start.name } : null);
  const [details, setDetails] = useState(h?.details ?? '');
  const [given, setGiven] = useState(h?.given_on ?? today);
  const [due, setDue] = useState(h ? (h.due_on ?? '') : start?.next_date && start.next_date > today ? start.next_date : addDays(today, 7));
  const [status, setStatus] = useState<HomeworkStatus>(review ? 'reviewed' : (h?.status ?? 'pending'));
  const [grade, setGrade] = useState(h?.grade ?? '');
  const [feedback, setFeedback] = useState(h?.feedback ?? '');
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const [sure, setSure] = useState(false);
  const err = (k: string) => (error?.field === k ? error.text : null);
  const submit = async () => {
    if (!who || !('id' in who)) return setError({ field: 'who', text: 'לאיזה תלמיד?' });
    if (!details.trim()) return setError({ field: 'details', text: 'מה המשימה?' });
    const out = h
      ? await save('PATCH', `/api/homework/${h.id}`, { details, given_on: given, due_on: due || null, status, grade, feedback })
      : await save('POST', '/api/homework', { student_id: who.id, lesson_id: lesson ?? null, details, given_on: given, due_on: due || null });
    if (out) { toast(h ? (review ? 'הבדיקה נשמרה' : 'המשימה עודכנה') : 'שיעורי הבית נרשמו'); close(); }
  };
  const remove = async () => {
    if (!sure) return setSure(true);
    if (await save('DELETE', `/api/homework/${h!.id}`)) { toast('המשימה נמחקה'); close(); }
  };
  const grading = h && status !== 'pending' && (
    <>
      <Field label="ציון" hint="מספר, אות או מילה"><Input value={grade} maxLength={40} data-autofocus={review || undefined} onChange={(e) => setGrade(e.target.value)} /></Field>
      <Field label="הערות על ההגשה"><Area value={feedback} onChange={(e) => setFeedback(e.target.value)} /></Field>
    </>
  );
  return (
    <SheetFrame title={review ? 'בדיקת שיעורי בית' : h ? 'שיעורי בית' : 'שיעורי בית חדשים'} sub={h ? `${h.student_name} · ניתן ${fmtRelative(h.given_on, today)}` : undefined} onSubmit={submit}
      footer={<><Button kind="primary" type="submit" busy={busy}>{review ? 'סיום בדיקה' : h ? 'שמירת השינויים' : 'הוספת המשימה'}</Button>{h && !review && <Button kind="danger" busy={busy} icon={<Trash2 size={17} />} onClick={remove}>{sure ? 'ללחוץ שוב למחיקה' : 'מחיקה'}</Button>}</>}>
      {review && <p className="quote">{details}</p>}
      {review && grading}
      {!h && <div className="field"><span className="label">תלמיד</span><StudentPicker value={who} autoFocus={!who} onPick={(p, s) => { setWho(p); setError(null); if (s?.next_date && s.next_date > today) setDue(s.next_date); }} />{err('who') && <span className="error" role="alert">{err('who')}</span>}</div>}
      {h && !review && <div className="field"><span className="label">סטטוס</span><Choice label="סטטוס" value={status} onChange={setStatus} options={[{ value: 'pending', label: 'ממתין' }, { value: 'submitted', label: 'הוגש' }, { value: 'reviewed', label: 'נבדק' }]} /></div>}
      {!review && <>
        <Field label="המשימה" error={err('details')}><Area data-autofocus={!!who && !h ? true : undefined} value={details} onChange={(e) => { setError(null); setDetails(e.target.value); }} /></Field>
        <div className="row">
          <Field label="ניתן בתאריך" half hint={fmtRelative(given, today)}><Input type="date" value={given} onChange={(e) => e.target.value && setGiven(e.target.value)} /></Field>
          <Field label="להגשה עד" half hint={due ? fmtRelative(due, today) : 'בלי תאריך'}><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        {grading}
        {h && h.status === 'pending' && <Button small icon={<MessageCircle size={17} />} onClick={() => open({ k: 'share', kind: 'homework', id: h.student_id })}>תזכורת לתלמיד</Button>}
      </>}
    </SheetFrame>
  );
}

/* ---------- share ---------- */

export function ShareSheet(p: { kind: 'summary' | 'lesson' | 'payment' | 'homework'; id: string; saved?: boolean }) {
  if (p.kind === 'summary' || p.kind === 'lesson') return <Load<LessonDetail> url={`/api/lessons/${p.id}`} title="שיתוף">{(l) => (p.kind === 'summary' ? <ShareSummary l={l} saved={p.saved} /> : <ShareLesson l={l} />)}</Load>;
  return <Load<StudentDetail> url={`/api/students/${p.id}`} title="תזכורת">{(s) => <ShareStudent s={s} kind={p.kind as 'payment' | 'homework'} />}</Load>;
}

function ShareLesson({ l }: { l: LessonDetail }) {
  return <Composer title="תזכורת לשיעור" name={l.student_name} phone={l.student_phone} text={lessonReminder(l, useMe().name)} />;
}
function ShareStudent({ s, kind }: { s: StudentDetail; kind: 'payment' | 'homework' }) {
  const me = useMe();
  const text = kind === 'payment'
    ? paymentReminder(s.name, s.debt, [...s.lessons].reverse(), me.settings.payment_details, me.name)
    : homeworkReminder(s.name, s.homework.filter((h) => h.status === 'pending'), me.name);
  return <Composer title={kind === 'payment' ? 'תזכורת לתשלום' : 'תזכורת לשיעורי בית'} name={s.name} phone={s.phone} text={text} />;
}

function ShareSummary({ l, saved }: { l: LessonDetail; saved?: boolean }) {
  const me = useMe();
  const [on, setOn] = useState<SummaryParts>({ topics: true, improve: true, notes: false, homework: true, payment: false });
  const parts: [keyof SummaryParts, string, boolean][] = [
    ['topics', 'נושאים', !!l.topics], ['improve', 'מה לשפר', !!l.improve], ['notes', 'הערות', !!l.notes], ['homework', 'שיעורי בית', l.homework.length > 0], ['payment', 'מצב תשלום', l.charge > 0],
  ];
  const shown = parts.filter((p) => p[2]);
  return (
    <Composer title={saved ? 'נשמר. לשלוח סיכום?' : 'סיכום שיעור'} skip={saved} name={l.student_name} phone={l.student_phone} text={lessonSummary(l, l.homework, me.name, on)}>
      {shown.length > 0 && (
        <div className="field"><span className="label">מה לכלול</span>
          <div className="chips" role="group" aria-label="מה לכלול">{shown.map(([k, label]) => <button key={k} type="button" aria-pressed={on[k]} onClick={() => setOn((o) => ({ ...o, [k]: !o[k] }))}>{label}</button>)}</div>
        </div>
      )}
    </Composer>
  );
}

function Composer({ title, name, phone, text, children, skip }: { title: string; name: string; phone: string; text: string; children?: React.ReactNode; skip?: boolean }) {
  const { close } = useSheets();
  // Holds the teacher's own wording until a different set of parts is chosen.
  const [own, setOwn] = useState<{ base: string; text: string } | null>(null);
  const value = own?.base === text ? own.text : text;
  const known = whatsappPhone(phone);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast('ההודעה הועתקה'); }
    catch { toast('הדפדפן חסם את ההעתקה. אפשר לסמן את הטקסט ולהעתיק ידנית.', { bad: true }); }
  };
  return (
    <SheetFrame title={title} sub={known ? `אל ${name}, ${phone}` : `אין מספר טלפון ל${name}: אנשי הקשר ייפתחו בוואטסאפ`}
      footer={<>
        <a className="btn whatsapp" href={whatsappUrl(phone, value)} target="_blank" rel="noopener noreferrer" data-autofocus><MessageCircle size={19} /><span>שליחה בוואטסאפ</span></a>
        <Button icon={<Copy size={17} />} onClick={copy}>העתקה</Button>
        {'share' in navigator && <Button icon={<Share2 size={17} />} aria-label="שיתוף באפליקציה אחרת" onClick={() => navigator.share({ text: value }).catch(() => {})} />}
        {skip && <Button kind="ghost" onClick={close}>לא עכשיו</Button>}
      </>}>
      {children}
      <Field label="ההודעה" hint="אפשר לערוך לפני השליחה"><Area className="message" value={value} onChange={(e) => setOwn({ base: text, text: e.target.value })} /></Field>
    </SheetFrame>
  );
}
