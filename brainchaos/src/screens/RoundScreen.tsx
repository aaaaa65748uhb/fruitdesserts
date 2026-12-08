import { AnimatePresence, motion } from 'framer-motion';
import { MODES } from '../../shared/modes';
import { Avatar } from '../components/Avatar';
import { Screen, TimerRing } from '../components/UI';
import { useClient, useStageRoom } from '../lib/store';
import { MindControl } from '../modes/MindControl';
import { WhoWrote } from '../modes/WhoWrote';
import { WrongQuestion } from '../modes/WrongQuestion';
import { Predict } from '../modes/Predict';
import { Defend } from '../modes/Defend';
import { FakeGenius } from '../modes/FakeGenius';

export function RoundScreen() {
  const room = useStageRoom('round');
  const r = room.round!;
  const m = MODES[r.mode];
  const me = room.players.find((p) => p.id === room.you);
  const v = r.view;
  const phaseKey = v ? `${v.phase}-${'step' in v ? v.step : ''}` : 'spectate';

  return (
    <Screen k="round" className="gap-3 pb-6 pt-3">
      {/* header */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-gradient-to-b from-void via-void/90 to-transparent px-4 pb-3 pt-1 ps-4 pe-16">
        <div
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl"
          style={{ background: `linear-gradient(135deg, ${m.from}, ${m.to})`, boxShadow: `0 0 18px ${m.from}88` }}
        >
          {m.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-xl leading-tight">{m.name}</div>
          <div className="flex items-center gap-2 text-xs font-bold text-white/60">
            <span>
              סיבוב {room.roundIndex + 1}/{room.totalRounds}
            </span>
            {r.double && <span className="rounded-full bg-sun px-1.5 text-void">x2</span>}
            {me && (
              <span className="flex items-center gap-1 text-lime">
                <Avatar avatar={me.avatar} size={16} /> {me.score.toLocaleString('he-IL')}
              </span>
            )}
          </div>
        </div>
        <TimerRing endsAt={r.endsAt} duration={r.duration} size={56} silent={r.done} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={phaseKey}
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 40 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="flex flex-1 flex-col gap-3"
        >
          {!v ? (
            <Spectator />
          ) : v.mode === 'mindControl' ? (
            <MindControl v={v} r={r} />
          ) : v.mode === 'whoWrote' ? (
            <WhoWrote v={v} r={r} />
          ) : v.mode === 'wrongQuestion' ? (
            <WrongQuestion v={v} r={r} />
          ) : v.mode === 'predict' ? (
            <Predict v={v} r={r} />
          ) : v.mode === 'defend' ? (
            <Defend v={v} r={r} />
          ) : (
            <FakeGenius v={v} r={r} />
          )}
        </motion.div>
      </AnimatePresence>
    </Screen>
  );
}

function Spectator() {
  return (
    <div className="glass m-auto flex flex-col items-center gap-3 rounded-3xl p-8 text-center">
      <motion.div className="text-6xl" animate={{ rotate: [0, 10, -10, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
        🍿
      </motion.div>
      <div className="font-display text-2xl">הסיבוב כבר התחיל</div>
      <div className="text-white/70">תצטרפו אוטומטית מהסיבוב הבא. בינתיים — תהנו מהדרמה.</div>
    </div>
  );
}
