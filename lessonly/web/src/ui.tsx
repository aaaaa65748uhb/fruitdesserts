import { Check, ChevronDown, LoaderCircle, Plus, Search, X } from 'lucide-react';
import { type ButtonHTMLAttributes, type ComponentProps, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HOMEWORK_LABEL, METHOD_LABEL, money, PAY_LABEL, STATUS_LABEL } from '../../shared/text.ts';
import { fmtMin, parseMin } from '../../shared/time.ts';
import { type Homework, type Lesson, LIST_MAX, METHODS, type Method, type Student } from '../../shared/types.ts';
import { useApi } from './api.ts';

type Kind = 'primary' | 'finish' | 'soft' | 'ghost' | 'danger';

export function Button({ kind = 'soft', busy, icon, children, className = '', small, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind; busy?: boolean; icon?: ReactNode; small?: boolean }) {
  return (
    <button type="button" {...p} className={`btn ${kind} ${small ? 'small' : ''} ${className}`} disabled={p.disabled || busy} aria-busy={busy || undefined}>
      {busy ? <LoaderCircle size={18} className="spin" /> : icon}
      {children && <span>{children}</span>}
    </button>
  );
}

/** Shown when a list reached its limit, so nobody takes the partial sum for the whole. */
export const Full = ({ n }: { n: number }) => (n < LIST_MAX ? null : <p className="notice">מוצגות {LIST_MAX.toLocaleString('he-IL')} השורות הראשונות, והסכום מחושב רק עליהן. חיפוש או תקופה קצרה יותר יציגו את השאר; הסיכומים המלאים נמצאים בדוחות.</p>);

export function Field({ label, hint, error, children, half }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; half?: boolean }) {
  return (
    <label className="field" data-half={half || undefined}>
      <span className="label">{label}</span>
      {children}
      {error ? <span className="error" role="alert">{error}</span> : hint && <span className="hint">{hint}</span>}
    </label>
  );
}

export const Input = (p: ComponentProps<'input'>) => <input {...p} className={`input ${p.className ?? ''}`} />;

/** Grows with its text, so long notes never hide behind a scroll bar. */
export function Area(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [p.value]);
  return <textarea rows={2} maxLength={5000} {...p} ref={ref} className={`input ${p.className ?? ''}`} />;
}

export const MoneyInput = ({ value, onText, ...p }: { value: string; onText: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) => (
  <span className="with-unit"><Input inputMode="decimal" dir="ltr" value={value} onChange={(e) => onText(e.target.value)} {...p} /><i>₪</i></span>
);
export const moneyText = (agorot: number) => String(agorot / 100);

export const TimeInput = ({ value, onMin, ...p }: { value: number; onMin: (m: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) => (
  <Input type="time" step={300} required {...p} value={fmtMin(value)} onChange={(e) => { const m = parseMin(e.target.value); if (m !== null) onMin(m); }} />
);

export function Choice<T extends string | number | boolean>({ value, options, onChange, label, wrap }: {
  value: T | null; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; wrap?: boolean;
}) {
  return (
    <div className={wrap ? 'chips' : 'segmented'} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export const MethodPicker = ({ value, onChange }: { value: Method | null; onChange: (m: Method) => void }) => (
  <Choice wrap label="אמצעי תשלום" value={value} onChange={onChange} options={METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m] }))} />
);

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span><i />
    </button>
  );
}

export const Money = ({ v, className = '' }: { v: number; className?: string }) => <bdi className={`num ${className}`}>{money(v)}</bdi>;

export const Tag = ({ tone, children }: { tone: 'pen' | 'green' | 'red' | 'amber' | 'gray'; children: ReactNode }) => <span className={`tag ${tone}`}>{children}</span>;

export const StatusTag = ({ l }: { l: Lesson }) => (
  <Tag tone={l.status === 'scheduled' ? 'pen' : l.status === 'completed' ? 'green' : 'gray'}>{STATUS_LABEL[l.status]}</Tag>
);
/** Says nothing about money until there is something to say. */
export const PayTag = ({ l }: { l: Lesson }) => {
  if (l.pay_status === 'none' || (l.status === 'scheduled' && l.paid === 0)) return null;
  return (
    <Tag tone={l.pay_status === 'paid' ? 'green' : l.pay_status === 'partial' ? 'amber' : 'red'}>
      {l.pay_status === 'partial' ? <>שולם <Money v={l.paid} /> מתוך <Money v={l.charge} /></> : PAY_LABEL[l.pay_status]}
    </Tag>
  );
};
export const HomeworkTag = ({ h }: { h: Homework }) => (
  <Tag tone={h.overdue ? 'red' : h.status === 'pending' ? 'gray' : h.status === 'submitted' ? 'amber' : 'green'}>{h.overdue ? 'באיחור' : HOMEWORK_LABEL[h.status]}</Tag>
);

export const Avatar = ({ name, big }: { name: string; big?: boolean }) => (
  <span className="avatar" data-big={big || undefined} aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('')}</span>
);

export const Empty = ({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="empty">{icon}<h3>{title}</h3>{children && <p>{children}</p>}{action}</div>
);

export const Loading = ({ rows = 4 }: { rows?: number }) => (
  <div className="skeleton" aria-busy="true" aria-label="טוען">{Array.from({ length: rows }, (_, i) => <i key={i} />)}</div>
);

export const Failed = ({ message, retry }: { message: string; retry: () => void }) => (
  <div className="empty"><h3>לא הצלחנו לטעון</h3><p>{message}</p><Button onClick={retry}>ניסיון נוסף</Button></div>
);

/** Shows the loading, error or ready state of one request. */
export function Ready<T>({ q, children, rows }: { q: { data: T | undefined; error: Error | null; refetch: () => void }; children: (data: T) => ReactNode; rows?: number }) {
  if (q.data !== undefined && q.data !== null) return <>{children(q.data)}</>;
  if (q.error) return <Failed message={q.error.message} retry={q.refetch} />;
  return <Loading rows={rows} />;
}

export const SearchInput = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <span className="search"><Search size={18} />
    <input className="input" type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    {value && <button type="button" aria-label="ניקוי" onClick={() => onChange('')}><X size={16} /></button>}
  </span>
);

export function Select<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <span className="select">
      <select className="input" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown size={16} />
    </span>
  );
}

export function useDebounced<T>(value: T, ms = 200): T {
  const [v, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export type Picked = { id: string; name: string } | { name: string } | null;

/** Type to find a student; Enter picks the first match, or creates a new one. */
export function StudentPicker({ value, onPick, allowNew, autoFocus }: { value: Picked; onPick: (p: Picked, s?: Student) => void; allowNew?: boolean; autoFocus?: boolean }) {
  const { data = [] } = useApi<Student[]>('/api/students?show=all');
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const leaving = useRef(0);
  const q = text.trim();
  const found = useMemo(() => data.filter((s) => (q ? s.name.includes(q) || s.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '\0') : !s.archived)).slice(0, 30), [data, q]);
  const canAdd = !!allowNew && q !== '' && !data.some((s) => s.name === q);
  const total = found.length + (canAdd ? 1 : 0);
  const pick = (i: number) => {
    const s = found[i];
    if (s) onPick({ id: s.id, name: s.name }, s);
    else if (canAdd) onPick({ name: q });
    else return;
    setOpen(false);
    setText('');
  };

  if (value) {
    return (
      <button type="button" className="picked" onClick={() => { onPick(null); setOpen(true); requestAnimationFrame(() => input.current?.focus()); }}>
        <Avatar name={value.name} /><b>{value.name}</b>{!('id' in value) && <Tag tone="amber">תלמיד חדש</Tag>}<span>החלפה</span>
      </button>
    );
  }
  return (
    <div className="combo">
      <Input
        ref={input} role="combobox" aria-expanded={open} aria-controls={id} aria-label="תלמיד" aria-activedescendant={open && total ? `${id}-${at}` : undefined}
        autoComplete="off" autoFocus={autoFocus} data-autofocus={autoFocus || undefined} placeholder={allowNew ? 'שם התלמיד – קיים או חדש' : 'חיפוש תלמיד'} value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); setAt(0); }}
        onFocus={() => { clearTimeout(leaving.current); setOpen(true); }} onBlur={() => { leaving.current = window.setTimeout(() => setOpen(false), 120); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt((a) => Math.min(a + 1, total - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && open && total) { e.preventDefault(); pick(at); }
          else if (e.key === 'Escape' && open && q) { e.preventDefault(); setText(''); }
        }}
      />
      {open && (total > 0 || q) && (
        <ul id={id} role="listbox">
          {found.map((s, i) => (
            <li key={s.id} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(i); }}>
              <Avatar name={s.name} /><span><b>{s.name}</b><small>{[s.subject, s.archived && 'בארכיון'].filter(Boolean).join(' · ')}</small></span>
            </li>
          ))}
          {canAdd && (
            <li id={`${id}-${found.length}`} role="option" aria-selected={at === found.length} onMouseEnter={() => setAt(found.length)} onMouseDown={(e) => { e.preventDefault(); pick(found.length); }}>
              <span className="avatar"><Plus size={16} /></span><span><b>הוספת „{q}”</b><small>תלמיד חדש</small></span>
            </li>
          )}
          {!total && <li className="none">לא נמצא תלמיד בשם הזה</li>}
        </ul>
      )}
    </div>
  );
}

export const CheckMark = () => <Check size={16} strokeWidth={3} />;

/** Colours and theme-color follow the choice at once, and it is remembered on this device. */
export type Theme = 'auto' | 'light' | 'dark';
export const getTheme = (): Theme => (localStorage.getItem('lessonly-theme') as Theme) ?? 'auto';
export function setTheme(t: Theme) {
  if (t === 'auto') localStorage.removeItem('lessonly-theme');
  else localStorage.setItem('lessonly-theme', t);
  applyTheme();
}
export function applyTheme() {
  const t = getTheme();
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = dark ? '#0f1424' : '#f3f5fa';
}
