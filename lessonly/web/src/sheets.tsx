import { X } from 'lucide-react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** Every dialog in the app. The open ones live in the browser history, so the
 *  phone's back button closes the top one instead of leaving the screen. */
export type Sheet =
  | { k: 'add' } | { k: 'more' } | { k: 'search' } | { k: 'bell' }
  | { k: 'lesson'; id: string }
  | { k: 'lesson-form'; id?: string; student?: string; date?: string; min?: number }
  | { k: 'finish'; id: string }
  | { k: 'missed'; id: string; status: 'cancelled' | 'no_show' }
  | { k: 'delete-lesson'; id: string }
  | { k: 'student-form'; id?: string }
  | { k: 'delete-student'; id: string }
  | { k: 'payment-form'; id?: string; student?: string; lesson?: string }
  | { k: 'homework-form'; id?: string; student?: string; lesson?: string; review?: boolean }
  | { k: 'share'; kind: 'summary' | 'lesson'; id: string; saved?: boolean }
  | { k: 'share'; kind: 'payment' | 'homework'; id: string }
  | { k: 'recovery'; code: string };

interface Ctx { open: (s: Sheet) => void; swap: (s: Sheet) => void; close: () => void }
const SheetContext = createContext<Ctx>(null!);
export const useSheets = () => useContext(SheetContext);

export function SheetProvider({ children, render }: { children: ReactNode; render: (s: Sheet) => ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const stack: Sheet[] = useMemo(() => (location.state as any)?.sheets ?? [], [location.state]);
  const now = useRef({ location, stack });
  now.current = { location, stack };
  // One step back at a time, even when the close button is pressed twice.
  const closing = useRef<string | null>(null);

  const ctx = useMemo<Ctx>(() => {
    const go = (sheets: Sheet[], replace: boolean) => {
      const l = now.current.location;
      navigate({ pathname: l.pathname, search: l.search }, { replace, preventScrollReset: true, state: { sheets } });
    };
    return {
      open: (s) => go([...now.current.stack, s], false),
      swap: (s) => go([...now.current.stack.slice(0, -1), s], now.current.stack.length > 0),
      close: () => {
        if (!now.current.stack.length || closing.current === now.current.location.key) return;
        closing.current = now.current.location.key;
        navigate(-1);
      },
    };
  }, [navigate]);

  // A closed sheet stays for a moment to play its way out. Worked out while
  // rendering, so the same element carries on instead of being built again.
  const [seen, setSeen] = useState(stack);
  const [ghost, setGhost] = useState<{ at: number; sheet: Sheet } | null>(null);
  if (stack !== seen) {
    setSeen(stack);
    setGhost(stack.length < seen.length ? { at: stack.length, sheet: seen[stack.length]! } : null);
  }
  useEffect(() => {
    if (!ghost) return;
    const t = setTimeout(() => setGhost(null), 200);
    return () => clearTimeout(t);
  }, [ghost]);

  const layers = stack.map((sheet, at) => ({ at, sheet, layer: at === stack.length - 1 ? 'top' as const : 'under' as const }));
  return (
    <SheetContext.Provider value={ctx}>
      {children}
      <div className="scrim" data-open={stack.length > 0 || undefined} />
      {[...layers, ...(ghost ? [{ ...ghost, layer: 'leaving' as const }] : [])].map(({ at, sheet, layer }) => (
        <LayerContext.Provider key={`${at}-${JSON.stringify(sheet)}`} value={layer}>{render(sheet)}</LayerContext.Provider>
      ))}
    </SheetContext.Provider>
  );
}

const LayerContext = createContext<'top' | 'under' | 'leaving'>('top');
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]';

export function SheetFrame({ title, sub, children, footer, wide, onSubmit }: {
  title: ReactNode; sub?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean; onSubmit?: () => void;
}) {
  const layer = useContext(LayerContext);
  const { close } = useSheets();
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const id = requestAnimationFrame(() => {
      setShown(true);
      const el = box.current;
      if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('[data-autofocus]') ?? el).focus({ preventScroll: true });
    });
    document.documentElement.classList.add('locked');
    return () => {
      cancelAnimationFrame(id);
      if (!document.querySelector('.sheet')) document.documentElement.classList.remove('locked');
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (layer !== 'top') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); }
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      const first = all[0], end = all[all.length - 1];
      if (!first || !end) return;
      const at = document.activeElement;
      if (e.shiftKey ? at === first || at === box.current : at === end) { e.preventDefault(); (e.shiftKey ? end : first).focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [layer, close]);

  // Drag the handle down to dismiss, on phones.
  const drag = useRef<{ y: number; t: number } | null>(null);
  const move = useCallback((y: number) => { if (box.current) box.current.style.transform = y > 0 ? `translateY(${y}px)` : ''; }, []);

  const Body = onSubmit ? 'form' : 'div';
  return (
    <div className="layer" data-open={(shown && layer !== 'leaving') || undefined} data-under={layer === 'under' || undefined} inert={layer !== 'top'} onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet" data-wide={wide || undefined} ref={box} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1}>
        <div
          className="grab"
          onPointerDown={(e) => { drag.current = { y: e.clientY, t: Date.now() }; e.currentTarget.setPointerCapture(e.pointerId); box.current!.style.transition = 'none'; }}
          onPointerMove={(e) => drag.current && move(e.clientY - drag.current.y)}
          onPointerUp={(e) => {
            const d = drag.current; drag.current = null;
            if (!d) return;
            box.current!.style.transition = '';
            const dy = e.clientY - d.y;
            move(0);
            if (dy > 110 || (dy > 24 && dy / (Date.now() - d.t) > 0.45)) close();
          }}
          onPointerCancel={() => { drag.current = null; box.current!.style.transition = ''; move(0); }}
        />
        <Body className="sheet-in" {...(onSubmit ? { noValidate: true, onSubmit: (e: any) => { e.preventDefault(); e.stopPropagation(); onSubmit(); } } : {})}>
          <header>
            <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
            <button type="button" className="icon-btn" onClick={close} aria-label="סגירה"><X size={20} /></button>
          </header>
          <div className="sheet-body">{children}</div>
          {footer && <footer>{footer}</footer>}
        </Body>
      </div>
    </div>
  );
}
