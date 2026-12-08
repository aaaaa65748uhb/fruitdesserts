import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import type { Avatar as AvatarT, ModeId, RoomSettings } from '../../shared/types';
import { ALL_MODES, LIMITS } from '../../shared/types';
import { LENGTHS, MODES, SPEEDS } from '../../shared/modes';
import { Avatar } from '../components/Avatar';
import { AvatarBuilder } from '../components/AvatarBuilder';
import { Button, Card, Pill, Screen } from '../components/UI';
import { act, saveProfile, toast, useClient, useStageRoom } from '../lib/store';
import { sfx } from '../lib/sound';

export function Lobby() {
  const room = useStageRoom('lobby');
  const me = room.players.find((p) => p.id === room.you)!;
  const isHost = room.hostId === room.you;
  const connected = room.players.filter((p) => p.connected);
  const allReady = connected.every((p) => p.ready || p.isHost);
  const [editing, setEditing] = useState(false);
  const link = `${location.origin}/r/${room.code}`;

  async function share() {
    sfx.tap();
    const text = `בואו לשחק איתי BrainChaos 🧠💥 קוד החדר: ${room.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'BrainChaos', text, url: link });
        return;
      } catch {
        /* cancelled */
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      toast('הקישור הועתק! 📋 הדביקו בקבוצה', 'success');
    } catch {
      toast(link);
    }
  }

  async function start() {
    if (!allReady && !confirm('לא כולם לחצו "מוכן". להתחיל בכל זאת?')) return;
    if (await act('lobby:start')) sfx.go();
  }

  return (
    <Screen k="lobby" className="gap-4 pb-28 pt-16">
      {/* room code */}
      <Card neon className="text-center">
        <div className="text-sm font-bold text-white/60">קוד החדר</div>
        <motion.div
          dir="ltr"
          className="font-display text-6xl tracking-[0.25em] text-gradient"
          initial={{ scale: 0.6 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 250, damping: 12 }}
        >
          {room.code}
        </motion.div>
        <div className="mt-3 flex gap-2">
          <Button variant="cyan" className="flex-1" onClick={share}>
            📲 שליחת הזמנה
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(room.code);
                toast('הקוד הועתק', 'success');
              } catch {
                /* ignore */
              }
            }}
          >
            📋
          </Button>
        </div>
      </Card>

      {/* players */}
      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-display text-2xl">השחקנים</h2>
          <Pill className="bg-white/10">
            {room.players.length}/{LIMITS.maxPlayers}
          </Pill>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <AnimatePresence>
            {room.players.map((p, i) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.5, rotate: -8 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18, delay: i * 0.03 }}
                className={`glass relative flex items-center gap-2 rounded-2xl p-2.5 ${p.id === room.you ? 'ring-2 ring-cyan/70' : ''}`}
              >
                <motion.div animate={p.ready ? { y: [0, -4, 0] } : {}} transition={{ repeat: Infinity, duration: 1.4 }}>
                  <Avatar avatar={p.avatar} size={46} dim={!p.connected} />
                </motion.div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">
                    {p.isHost && '👑 '}
                    {p.name}
                  </div>
                  <div className={`text-xs font-bold ${!p.connected ? 'text-white/40' : p.ready || p.isHost ? 'text-lime' : 'text-sun'}`}>
                    {!p.connected ? 'מנותק' : p.isHost ? 'מארח' : p.ready ? 'מוכן ✓' : 'עוד לא מוכן'}
                  </div>
                </div>
                {isHost && p.id !== room.you && (
                  <button
                    aria-label="הוצאה"
                    onClick={() => confirm(`להוציא את ${p.name} מהחדר?`) && act('lobby:kick', { playerId: p.id })}
                    className="absolute left-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/40 text-xs text-white/60"
                  >
                    ✕
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {room.players.length < 3 && (
            <motion.div
              animate={{ opacity: [0.4, 0.8, 0.4] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="flex items-center justify-center rounded-2xl border-2 border-dashed border-white/20 p-3 text-center text-sm text-white/60"
            >
              מחכים לעוד {3 - room.players.length} לפחות…
            </motion.div>
          )}
        </div>
        <button onClick={() => setEditing(true)} className="mt-2 w-full py-1 text-sm font-bold text-cyan">
          ✏️ עריכת הדמות שלי
        </button>
      </div>

      <SettingsPanel settings={room.settings} isHost={isHost} />

      {/* sticky footer */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md bg-gradient-to-t from-void via-void/95 to-transparent px-4 pt-6 safe-bottom">
        {isHost ? (
          <Button big className="shine w-full" disabled={connected.length < LIMITS.minPlayers} onClick={start}>
            {connected.length < LIMITS.minPlayers ? `צריך לפחות ${LIMITS.minPlayers} שחקנים` : '🎮 מתחילים את הטורניר!'}
          </Button>
        ) : (
          <Button
            big
            variant={me.ready ? 'ghost' : 'lime'}
            className="w-full"
            onClick={() => {
              act('lobby:ready', { ready: !me.ready });
              if (!me.ready) sfx.submit();
            }}
          >
            {me.ready ? '✓ מוכנים! (לחצו לביטול)' : '🙋 לחצו כשאתם מוכנים'}
          </Button>
        )}
        {!isHost && <p className="mt-2 text-center text-xs text-white/50">המארח יתחיל את המשחק כשכולם מוכנים</p>}
      </div>

      <ProfileSheet open={editing} onClose={() => setEditing(false)} name={me.name} avatar={me.avatar} />
    </Screen>
  );
}

function Seg<T extends string>({ value, options, onChange, disabled }: { value: T; options: { v: T; label: string; sub?: string }[]; onChange: (v: T) => void; disabled: boolean }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button
          key={o.v}
          disabled={disabled}
          onClick={() => {
            sfx.select();
            onChange(o.v);
          }}
          className={`rounded-xl px-2 py-2 text-center transition ${value === o.v ? 'bg-electric font-bold shadow-neon' : 'bg-white/[.06] text-white/70'} ${disabled ? 'cursor-default' : ''}`}
        >
          <div className="font-bold">{o.label}</div>
          {o.sub && <div className="text-[11px] opacity-75">{o.sub}</div>}
        </button>
      ))}
    </div>
  );
}

function SettingsPanel({ settings, isHost }: { settings: RoomSettings; isHost: boolean }) {
  const update = (patch: Partial<RoomSettings>) => act('lobby:settings', { settings: { ...settings, ...patch } });
  const toggleMode = (m: ModeId) => {
    const has = settings.modes.includes(m);
    if (has && settings.modes.length === 1) {
      toast('חייב להשאיר לפחות משחק אחד', 'error');
      return;
    }
    update({ modes: has ? settings.modes.filter((x) => x !== m) : [...settings.modes, m] });
  };
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl">הגדרות טורניר</h2>
        {!isHost && <span className="text-xs text-white/50">רק המארח משנה</span>}
      </div>
      <div className="text-sm font-bold text-white/60">אורך</div>
      <Seg
        disabled={!isHost}
        value={settings.length}
        onChange={(length) => update({ length })}
        options={(Object.keys(LENGTHS) as RoomSettings['length'][]).map((k) => ({ v: k, label: LENGTHS[k].name, sub: LENGTHS[k].desc.split('·')[0] }))}
      />
      <div className="text-sm font-bold text-white/60">קצב טיימרים</div>
      <Seg
        disabled={!isHost}
        value={settings.speed}
        onChange={(speed) => update({ speed })}
        options={(Object.keys(SPEEDS) as RoomSettings['speed'][]).map((k) => ({ v: k, label: SPEEDS[k].name }))}
      />
      <div className="text-sm font-bold text-white/60">משחקים בטורניר</div>
      <div className="grid grid-cols-2 gap-1.5">
        {ALL_MODES.map((m) => {
          const on = settings.modes.includes(m);
          return (
            <button
              key={m}
              disabled={!isHost}
              onClick={() => {
                sfx.select();
                toggleMode(m);
              }}
              className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-start text-sm font-bold transition ${on ? 'bg-white/[.12]' : 'bg-white/[.03] opacity-45'}`}
              style={on ? { boxShadow: `inset 0 0 0 2px ${MODES[m].from}` } : undefined}
            >
              <span className="text-xl">{MODES[m].emoji}</span>
              <span className="leading-tight">{MODES[m].name}</span>
            </button>
          );
        })}
      </div>
      <button
        disabled={!isHost}
        onClick={() => {
          sfx.select();
          update({ doubleRounds: !settings.doubleRounds });
        }}
        className={`flex items-center justify-between rounded-xl px-3 py-2.5 font-bold ${settings.doubleRounds ? 'bg-sun/20 text-sun' : 'bg-white/[.05] text-white/50'}`}
      >
        <span>⚡ סיבובי הפתעה עם ניקוד כפול</span>
        <span>{settings.doubleRounds ? 'פעיל' : 'כבוי'}</span>
      </button>
    </Card>
  );
}

function ProfileSheet({ open, onClose, name: initialName, avatar: initialAvatar }: { open: boolean; onClose: () => void; name: string; avatar: AvatarT }) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            initial={{ y: 400 }}
            animate={{ y: 0 }}
            exit={{ y: 400 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="glass safe-bottom w-full max-w-md rounded-t-[2rem] bg-night/95 p-5"
          >
            <div className="mb-3 flex items-center gap-3">
              <Avatar avatar={avatar} size={70} />
              <input
                dir="auto"
                value={name}
                maxLength={LIMITS.nameMax}
                onChange={(e) => setName(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl border-2 border-white/15 bg-black/40 px-4 py-3 text-xl font-bold outline-none focus:border-cyan"
              />
            </div>
            <AvatarBuilder value={avatar} onChange={setAvatar} />
            <Button
              className="mt-4 w-full"
              variant="lime"
              onClick={async () => {
                if (await act('lobby:profile', { name, avatar })) {
                  saveProfile({ name: name.trim(), avatar });
                  onClose();
                }
              }}
            >
              שמירה
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
