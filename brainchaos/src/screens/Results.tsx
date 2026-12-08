import { motion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { MODES } from '../../shared/modes';
import { Avatar } from '../components/Avatar';
import { Button, CountUp, Screen, TimerRing } from '../components/UI';
import { act, useClient, useStageRoom } from '../lib/store';
import { sfx } from '../lib/sound';

export function Results() {
  const room = useStageRoom('results');
  const res = room.results!;
  const m = MODES[res.mode];
  const pressed = room.continued.includes(room.you);
  const myDelta = res.deltas[room.you] ?? 0;

  // ranking before/after to animate position changes
  const rows = useMemo(() => {
    const after = [...room.players].sort((a, b) => b.score - a.score);
    const before = [...room.players].sort((a, b) => b.score - (res.deltas[b.id] ?? 0) - (a.score - (res.deltas[a.id] ?? 0)));
    return after.map((p, i) => ({ p, rank: i + 1, moved: before.findIndex((x) => x.id === p.id) - i, delta: res.deltas[p.id] ?? 0 }));
  }, [room.players, res.deltas]);
  const isLast = room.roundIndex + 1 >= room.totalRounds;

  useEffect(() => {
    if (myDelta > 0) setTimeout(() => sfx.point(), 700);
  }, [myDelta]);

  return (
    <Screen k="results" className="gap-4 pb-8 pt-16">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-bold text-white/60">
            סיבוב {room.roundIndex + 1}/{room.totalRounds} · {m.emoji} {m.name}
          </div>
          <h1 className="font-display text-4xl">לוח התוצאות</h1>
        </div>
        <TimerRing endsAt={res.endsAt} duration={res.duration} size={52} silent />
      </div>

      {res.double && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="rounded-2xl bg-sun/20 py-2 text-center font-display text-xl text-sun ring-2 ring-sun"
        >
          ⚡ הנקודות בסיבוב הזה הוכפלו!
        </motion.div>
      )}

      <div className="flex flex-col gap-1.5">
        {res.highlights.map((h, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 + i * 0.25 }}
            className="glass rounded-2xl px-4 py-2.5 text-[15px] font-bold leading-snug"
          >
            {h}
          </motion.div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {rows.map(({ p, rank, moved, delta }, i) => (
          <motion.div
            key={p.id}
            layout
            initial={{ opacity: 0, y: 30 * (moved || 1) }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 + i * 0.08, type: 'spring', stiffness: 220, damping: 22 }}
            className={`flex items-center gap-3 rounded-2xl p-2.5 ${
              p.id === room.you ? 'bg-electric/25 ring-2 ring-electric' : rank === 1 ? 'bg-sun/10 ring-1 ring-sun/50' : 'glass'
            }`}
          >
            <span className={`w-7 text-center font-display text-2xl ${rank === 1 ? 'text-sun' : rank === 2 ? 'text-white/80' : rank === 3 ? 'text-[#ff9a5a]' : 'text-white/50'}`}>
              {rank}
            </span>
            <Avatar avatar={p.avatar} size={40} dim={!p.connected} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">
                {p.name} {rank === 1 && '👑'}
              </div>
              {moved > 0 && <div className="text-xs font-bold text-lime">▲ עלה {moved}</div>}
              {moved < 0 && <div className="text-xs font-bold text-[#ff5c7a]">▼ ירד {-moved}</div>}
            </div>
            {delta > 0 && (
              <motion.span
                initial={{ scale: 0, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ delay: 1 + i * 0.1, type: 'spring', stiffness: 500, damping: 12 }}
                className="rounded-full bg-lime/20 px-2 py-0.5 text-sm font-bold text-lime"
              >
                +{delta}
              </motion.span>
            )}
            <span className="w-16 text-end font-display text-xl">
              <CountUp from={p.score - delta} to={p.score} duration={1.4} />
            </span>
          </motion.div>
        ))}
      </div>

      <Button variant={pressed ? 'ghost' : 'cyan'} disabled={pressed} className="mt-auto w-full" onClick={() => act('game:next')}>
        {pressed ? `מחכים לשאר (${room.continued.length}/${room.players.filter((p) => p.connected).length})` : isLast ? '🏆 לטקס הניצחון!' : 'לסיבוב הבא ⏭'}
      </Button>
    </Screen>
  );
}
