import { useSyncExternalStore } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';

interface Toast { id: number; text: string; bad?: boolean; action?: { label: string; run: () => void }; leaving?: boolean }

let items: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const set = (v: Toast[]) => { items = v; for (const l of listeners) l(); };

function dismiss(id: number) {
  set(items.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
  setTimeout(() => set(items.filter((t) => t.id !== id)), 200);
}

export function toast(text: string, opts: Pick<Toast, 'bad' | 'action'> = {}) {
  const id = next++;
  set([...items.slice(-2), { id, text, ...opts }]);
  setTimeout(() => dismiss(id), opts.action || opts.bad ? 7000 : 3500);
}

export function Toaster() {
  const list = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => items);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="toast" data-bad={t.bad || undefined} data-leaving={t.leaving || undefined}>
          {t.bad ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
          <span>{t.text}</span>
          {t.action && <button onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}
