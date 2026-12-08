import { motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import type { ModeId, RoundView } from '../../shared/types';
import { MODES } from '../../shared/modes';
import { Avatar } from '../components/Avatar';
import { Button, Submitted, TextBox, usePlayers, WaitingOn } from '../components/UI';
import { gameAction, useClient } from '../lib/store';
import { sfx } from '../lib/sound';

export function QuestionCard({ mode, label, children, big }: { mode: ModeId; label?: string; children: ReactNode; big?: boolean }) {
  const m = MODES[mode];
  return (
    <motion.div
      initial={{ rotateX: 70, opacity: 0, y: -20 }}
      animate={{ rotateX: 0, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 16 }}
      className="relative overflow-hidden rounded-3xl p-[2px]"
      style={{ background: `linear-gradient(135deg, ${m.from}, ${m.to})`, boxShadow: `0 10px 40px ${m.from}55` }}
    >
      <div className="rounded-[calc(1.5rem-2px)] bg-night/90 px-5 py-4">
        {label && <div className="mb-1 text-sm font-bold" style={{ color: m.from }}>{label}</div>}
        <div dir="auto" className={`font-display leading-snug ${big ? 'text-3xl' : 'text-2xl'}`}>
          {children}
        </div>
      </div>
    </motion.div>
  );
}

/** Continue button for reveal phases */
export function NextBar({ r }: { r: RoundView }) {
  return (
    <div className="mt-auto flex flex-col gap-2 pt-2">
      <Button
        variant={r.done ? 'ghost' : 'cyan'}
        disabled={r.done}
        className="w-full"
        onClick={() => gameAction('next')}
      >
        {r.done ? 'מחכים לשאר…' : 'המשך ⏭'}
      </Button>
      <WaitingOn ids={r.waitingOn} label="עוד לא המשיכו:" />
    </div>
  );
}

export function useMe() {
  return useClient((s) => s.room?.you ?? '');
}

/** Text submission block with automatic "submitted" state */
export function WriteBox({
  r,
  mine,
  max,
  rows = 3,
  placeholder,
  action,
  field = 'text',
  doneText,
  hint,
}: {
  r: RoundView;
  mine: string | null;
  max: number;
  rows?: number;
  placeholder: string;
  action: string;
  field?: string;
  doneText?: string;
  hint?: ReactNode;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (mine)
    return (
      <>
        <Submitted text={doneText}>
          <div dir="auto" className="mt-1 rounded-2xl bg-white/10 px-4 py-2 text-white/85">
            ״{mine}״
          </div>
        </Submitted>
        <WaitingOn ids={r.waitingOn} />
      </>
    );
  const submit = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    const ok = await gameAction(action, { [field]: text });
    setBusy(false);
    if (ok) sfx.submit();
  };
  return (
    <div className="flex flex-col gap-3">
      {hint}
      <TextBox value={text} onChange={setText} max={max} rows={rows} placeholder={placeholder} autoFocus onSubmit={rows === 1 ? submit : undefined} />
      <Button variant="lime" big disabled={!text.trim() || busy} onClick={submit}>
        שליחה 🚀
      </Button>
      <WaitingOn ids={r.waitingOn} label="עדיין כותבים:" />
    </div>
  );
}

export function AvatarStack({ ids, size = 26 }: { ids: string[]; size?: number }) {
  const players = usePlayers();
  return (
    <div className="flex flex-wrap items-center gap-0.5">
      {ids.map((id, i) => {
        const p = players.get(id);
        return p ? (
          <motion.span
            key={id}
            initial={{ scale: 0, y: -10 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 400, damping: 14 }}
            title={p.name}
          >
            <Avatar avatar={p.avatar} size={size} />
          </motion.span>
        ) : null;
      })}
    </div>
  );
}

/** Grid of players to pick from (suspects, authors, etc.) */
export function PlayerPicker({
  ids,
  selected,
  onPick,
  disabled,
}: {
  ids: string[];
  selected: string | null;
  onPick: (id: string) => void;
  disabled?: boolean;
}) {
  const players = usePlayers();
  return (
    <div className="grid grid-cols-3 gap-2">
      {ids.map((id, i) => {
        const p = players.get(id);
        if (!p) return null;
        const sel = selected === id;
        return (
          <motion.button
            key={id}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: sel ? 1.06 : 1 }}
            transition={{ delay: i * 0.04, type: 'spring', stiffness: 400, damping: 20 }}
            whileTap={disabled ? undefined : { scale: 0.9 }}
            disabled={disabled}
            onClick={() => {
              sfx.select();
              onPick(id);
            }}
            className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${
              sel ? 'border-hot bg-hot/20 shadow-[0_0_22px_rgba(255,43,214,.5)]' : 'border-white/10 bg-white/[.05]'
            } ${disabled && !sel ? 'opacity-50' : ''}`}
          >
            <Avatar avatar={p.avatar} size={48} dim={!p.connected} />
            <span className="w-full truncate text-center text-sm font-bold">{p.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

export function Banner({ children, color = '#b026ff', pulse }: { children: ReactNode; color?: string; pulse?: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={pulse ? { scale: [1, 1.03, 1], opacity: 1 } : { scale: 1, opacity: 1 }}
      transition={pulse ? { scale: { repeat: Infinity, duration: 1.6 } } : { type: 'spring' }}
      className="rounded-2xl px-4 py-3 text-center font-bold"
      style={{ background: `${color}26`, border: `1.5px solid ${color}`, boxShadow: `0 0 24px ${color}44` }}
    >
      {children}
    </motion.div>
  );
}
