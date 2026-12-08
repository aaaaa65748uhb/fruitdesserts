import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ChatMsg, PublicPlayer } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { act, serverNow, useClient } from '../lib/store';
import { sfx } from '../lib/sound';
import { Avatar } from './Avatar';

// ---------------------------------------------------------------- background
export function Background() {
  const sparks = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${(i * 53) % 100}%`,
        delay: `${(i * 1.7) % 12}s`,
        dur: `${9 + ((i * 7) % 9)}s`,
        size: i % 3 === 0 ? 4 : 2,
      })),
    [],
  );
  return (
    <div className="bg-stage" aria-hidden>
      <div className="blob blob-a" />
      <div className="blob blob-b" />
      <div className="blob blob-c" />
      <div className="grid-floor" />
      {sparks.map((s, i) => (
        <span
          key={i}
          className="spark"
          style={{ left: s.left, bottom: 0, animationDelay: s.delay, animationDuration: s.dur, width: s.size, height: s.size }}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- buttons
type BtnVariant = 'primary' | 'cyan' | 'lime' | 'ghost' | 'danger';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-gradient-to-l from-electric to-hot text-white shadow-[0_6px_0_#5b0f8a,0_10px_30px_rgba(176,38,255,.45)]',
  cyan: 'bg-gradient-to-l from-cyan to-[#3b82f6] text-void shadow-[0_6px_0_#00607a,0_10px_30px_rgba(0,229,255,.35)]',
  lime: 'bg-gradient-to-l from-lime to-[#3fd400] text-void shadow-[0_6px_0_#2d7a00,0_10px_30px_rgba(163,255,18,.35)]',
  ghost: 'bg-white/10 text-white border border-white/15 shadow-[0_4px_0_rgba(0,0,0,.35)]',
  danger: 'bg-gradient-to-l from-[#ff3b5c] to-[#ff7a2b] text-white shadow-[0_6px_0_#8a0f22]',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  disabled,
  big,
  onClick,
  ...rest
}: { variant?: BtnVariant; big?: boolean } & HTMLMotionProps<'button'>) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { y: 4, scale: 0.98 }}
      whileHover={disabled ? undefined : { scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
      disabled={disabled}
      onClick={(e) => {
        if (disabled) return;
        sfx.tap();
        onClick?.(e);
      }}
      className={`relative select-none rounded-2xl font-display tracking-wide transition-opacity ${
        big ? 'px-6 py-4 text-2xl' : 'px-5 py-3 text-lg'
      } ${BTN[variant]} ${disabled ? 'opacity-40 saturate-50' : ''} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function Card({ children, className = '', neon, ...rest }: { neon?: boolean } & HTMLMotionProps<'div'>) {
  return (
    <motion.div className={`glass rounded-3xl p-4 ${neon ? 'neon-border' : ''} ${className}`} {...rest}>
      {children}
    </motion.div>
  );
}

export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${className}`}>{children}</span>;
}

// ---------------------------------------------------------------- screen wrapper
export function Screen({ children, k, className = '' }: { children: ReactNode; k: string; className?: string }) {
  return (
    <motion.main
      key={k}
      initial={{ opacity: 0, y: 24, scale: 0.98, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -18, scale: 0.98, filter: 'blur(6px)' }}
      transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
      className={`relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 safe-top safe-bottom ${className}`}
    >
      {children}
    </motion.main>
  );
}

// ---------------------------------------------------------------- timer
export function useNow(interval = 200) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

export function TimerRing({ endsAt, duration, size = 64, silent }: { endsAt: number | null; duration: number; size?: number; silent?: boolean }) {
  const now = useNow(100);
  const left = endsAt ? Math.max(0, endsAt - now) : 0;
  const secs = Math.ceil(left / 1000);
  const frac = endsAt && duration ? Math.min(1, left / duration) : 0;
  const last = useRef(secs);
  useEffect(() => {
    if (silent || !endsAt) return;
    if (secs !== last.current && secs > 0 && secs <= 5) secs <= 3 ? sfx.tickUrgent() : sfx.tick();
    last.current = secs;
  }, [secs, silent, endsAt]);
  if (!endsAt) return null;
  const r = 26;
  const c = 2 * Math.PI * r;
  const urgent = secs <= 5;
  const color = urgent ? '#ff3b5c' : frac < 0.4 ? '#ffb800' : '#a3ff12';
  return (
    <motion.div
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
      animate={urgent ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={urgent ? { repeat: Infinity, duration: 1 } : undefined}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="-rotate-90">
        <circle cx="32" cy="32" r={r} stroke="rgba(255,255,255,.12)" strokeWidth="6" fill="rgba(7,3,15,.6)" />
        <circle
          cx="32"
          cy="32"
          r={r}
          stroke={color}
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .1s linear, stroke .3s', filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <span className="absolute font-display text-xl tabular-nums" style={{ color }}>
        {secs}
      </span>
    </motion.div>
  );
}

// ---------------------------------------------------------------- players
export function usePlayers() {
  const room = useClient((s) => s.room);
  return useMemo(() => {
    const map = new Map<string, PublicPlayer>();
    room?.players.forEach((p) => map.set(p.id, p));
    return map;
  }, [room?.players]);
}

export function PlayerTag({ id, size = 28, className = '' }: { id: string; size?: number; className?: string }) {
  const players = usePlayers();
  const p = players.get(id);
  if (!p) return <span className={className}>???</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 align-middle ${className}`}>
      <Avatar avatar={p.avatar} size={size} dim={!p.connected} />
      <span className="font-bold">{p.name}</span>
    </span>
  );
}

export function WaitingOn({ ids, label = 'מחכים ל־' }: { ids: string[]; label?: string }) {
  const players = usePlayers();
  if (!ids.length) return null;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap items-center justify-center gap-2 text-sm text-white/70">
      <span>{label}</span>
      <AnimatePresence>
        {ids.map((id) => {
          const p = players.get(id);
          return p ? (
            <motion.span
              key={id}
              layout
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="flex items-center gap-1 rounded-full bg-white/10 py-0.5 pe-2.5 ps-1"
            >
              <motion.span animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 1.2, delay: Math.random() }}>
                <Avatar avatar={p.avatar} size={22} />
              </motion.span>
              {p.name}
            </motion.span>
          ) : null;
        })}
      </AnimatePresence>
    </motion.div>
  );
}

/** Shown after you've submitted: playful waiting card */
export function Submitted({ text = 'נשלח! מחכים לשאר החבר׳ה…', children }: { text?: string; children?: ReactNode }) {
  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0, rotate: -6 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      className="glass mx-auto my-4 flex w-full flex-col items-center gap-2 rounded-3xl p-6 text-center"
    >
      <motion.div className="text-5xl" animate={{ rotate: [0, 12, -12, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
        ✅
      </motion.div>
      <div className="font-display text-xl">{text}</div>
      {children}
    </motion.div>
  );
}

// ---------------------------------------------------------------- text input
export function TextBox({
  value,
  onChange,
  max,
  placeholder,
  rows = 3,
  autoFocus,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  max: number;
  placeholder?: string;
  rows?: number;
  autoFocus?: boolean;
  onSubmit?: () => void;
}) {
  const Tag = rows > 1 ? 'textarea' : 'input';
  return (
    <div className="relative">
      <Tag
        dir="auto"
        value={value}
        autoFocus={autoFocus}
        maxLength={max}
        rows={rows}
        placeholder={placeholder}
        enterKeyHint="send"
        onKeyDown={(e: any) => {
          if (e.key === 'Enter' && !e.shiftKey && onSubmit) {
            e.preventDefault();
            onSubmit();
          }
        }}
        onChange={(e: any) => onChange(e.target.value)}
        className="w-full resize-none rounded-2xl border-2 border-white/15 bg-black/40 px-4 py-3 text-lg text-white outline-none transition placeholder:text-white/35 focus:border-cyan focus:shadow-cyan"
      />
      <span className={`absolute bottom-2 left-3 text-xs tabular-nums ${value.length > max * 0.9 ? 'text-hot' : 'text-white/40'}`}>
        {value.length}/{max}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- chat
export function Chat({ messages, enabled, compact }: { messages: ChatMsg[]; enabled: boolean; compact?: boolean }) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const me = useClient((s) => s.room?.you);
  const lastLen = useRef(messages.length);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
    if (messages.length > lastLen.current && messages[messages.length - 1]?.playerId !== me) sfx.chat();
    lastLen.current = messages.length;
  }, [messages.length, me, messages]);
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    await act('chat:send', { text: t });
  };
  return (
    <div className="glass flex flex-col rounded-3xl p-2">
      <div ref={ref} className={`no-scrollbar flex flex-col gap-1.5 overflow-y-auto px-1 ${compact ? 'h-32' : 'h-44'}`}>
        {messages.length === 0 && <div className="m-auto text-sm text-white/40">💬 הצ׳אט ריק. מישהו מתחיל?</div>}
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, x: m.playerId === me ? -20 : 20, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              className={`flex items-start gap-1.5 ${m.playerId === me ? 'flex-row-reverse' : ''}`}
            >
              <ChatAvatar id={m.playerId} />
              <div className={`max-w-[80%] rounded-2xl px-3 py-1.5 text-[15px] leading-snug ${m.playerId === me ? 'bg-electric/40' : 'bg-white/10'}`}>
                <ChatName id={m.playerId} />
                <div dir="auto" className="break-words">{m.text}</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {enabled && (
        <div className="mt-2 flex gap-2">
          <input
            dir="auto"
            value={text}
            maxLength={LIMITS.chat}
            enterKeyHint="send"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="כתבו משהו משכנע…"
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 outline-none focus:border-cyan"
          />
          <Button variant="cyan" className="!px-4 !py-2 !text-base" onClick={send}>
            שלח
          </Button>
        </div>
      )}
    </div>
  );
}
function ChatAvatar({ id }: { id: string }) {
  const p = usePlayers().get(id);
  return p ? <Avatar avatar={p.avatar} size={26} /> : null;
}
function ChatName({ id }: { id: string }) {
  const p = usePlayers().get(id);
  return <div className="text-[11px] font-bold text-cyan/90">{p?.name}</div>;
}

// ---------------------------------------------------------------- counting number
export function CountUp({ to, from = 0, duration = 1.2, className = '' }: { to: number; from?: number; duration?: number; className?: string }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / (duration * 1000));
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(from + (to - from) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, from, duration]);
  return <span className={`tabular-nums ${className}`}>{v.toLocaleString('he-IL')}</span>;
}

/** A big option button used in many modes */
export function OptionButton({
  children,
  selected,
  disabled,
  onClick,
  index = 0,
  accent = '#b026ff',
  className = '',
}: {
  children: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  index?: number;
  accent?: string;
  className?: string;
}) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 18, rotateX: -30 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: selected ? 1.02 : 1 }}
      transition={{ delay: index * 0.06, type: 'spring', stiffness: 300, damping: 22 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        sfx.select();
        onClick?.();
      }}
      className={`relative w-full rounded-2xl border-2 px-4 py-3.5 text-start text-lg font-bold leading-snug transition-colors ${
        selected ? 'text-white' : 'border-white/10 bg-white/[.06] text-white/90'
      } ${disabled && !selected ? 'opacity-50' : ''} ${className}`}
      style={selected ? { borderColor: accent, background: `${accent}33`, boxShadow: `0 0 22px ${accent}66` } : undefined}
    >
      {children}
    </motion.button>
  );
}
