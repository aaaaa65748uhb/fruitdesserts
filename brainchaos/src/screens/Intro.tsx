import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { MODES } from '../../shared/modes';
import { Button, Card, Screen, useNow } from '../components/UI';
import { act, useClient, useStageRoom } from '../lib/store';
import { sfx } from '../lib/sound';

export function Intro() {
  const room = useStageRoom('intro');
  const intro = room.intro!;
  const m = MODES[intro.mode];
  const now = useNow(100);
  const left = Math.max(0, intro.endsAt - now);
  const secs = Math.ceil(left / 1000);
  const [showDouble, setShowDouble] = useState(intro.double);
  const pressed = room.continued.includes(room.you);
  const last = useRef(99);

  useEffect(() => {
    if (intro.double) {
      sfx.double();
      const t = setTimeout(() => setShowDouble(false), 2200);
      return () => clearTimeout(t);
    }
  }, [intro.double]);
  useEffect(() => {
    if (secs !== last.current && secs <= 3 && secs > 0) sfx.countdown();
    if (secs === 0 && last.current > 0) sfx.go();
    last.current = secs;
  }, [secs]);

  return (
    <Screen k="intro" className="justify-center gap-5 py-16">
      <AnimatePresence>
        {showDouble && (
          <motion.div
            className="fixed inset-0 z-30 grid place-items-center bg-void/80 backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.4 }}
          >
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: [0, 1.3, 1], rotate: [-30, 8, -4, 0], x: [0, -8, 8, -5, 5, 0] }}
              transition={{ duration: 0.9 }}
              className="text-center"
            >
              <div className="text-8xl">⚡</div>
              <div className="font-display text-6xl text-sun drop-shadow-[0_0_30px_rgba(255,184,0,.8)]">ניקוד כפול!</div>
              <div className="mt-2 text-xl text-white/80">סיבוב הפתעה — כל נקודה שווה פי 2</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center font-bold text-white/60">
        סיבוב {room.roundIndex + 1} מתוך {room.totalRounds}
        {intro.double && <span className="ms-2 rounded-full bg-sun px-2 py-0.5 text-sm text-void">x2</span>}
      </motion.div>

      <motion.div
        className="mx-auto grid h-40 w-40 place-items-center rounded-[2.5rem] text-8xl"
        style={{ background: `linear-gradient(135deg, ${m.from}, ${m.to})`, boxShadow: `0 0 60px ${m.from}99` }}
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 12, delay: 0.1 }}
      >
        <motion.span animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 2.2 }}>
          {m.emoji}
        </motion.span>
      </motion.div>

      <div className="text-center">
        <motion.h1
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, type: 'spring' }}
          className="font-display text-5xl leading-tight"
          style={{ textShadow: `0 0 28px ${m.from}` }}
        >
          {m.name}
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-1 text-lg text-white/75">
          {m.tagline}
        </motion.p>
      </div>

      <Card className="flex flex-col gap-2">
        {m.rules.map((r, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 + i * 0.15 }}
            className="flex gap-2 text-[17px] leading-snug"
          >
            <span className="font-display text-cyan">{i + 1}.</span>
            <span>{r}</span>
          </motion.div>
        ))}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-1 flex flex-wrap gap-1.5">
          {m.scoring.map((s) => (
            <span key={s} className="rounded-full bg-lime/15 px-2.5 py-1 text-xs font-bold text-lime">
              {s}
            </span>
          ))}
        </motion.div>
      </Card>

      <div className="flex flex-col items-center gap-2">
        <AnimatePresence mode="popLayout">
          {secs <= 3 && secs > 0 && (
            <motion.div
              key={secs}
              initial={{ scale: 2.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              className="font-display text-7xl text-lime drop-shadow-[0_0_24px_rgba(163,255,18,.8)]"
            >
              {secs}
            </motion.div>
          )}
        </AnimatePresence>
        {secs > 3 && (
          <Button
            variant={pressed ? 'ghost' : 'lime'}
            disabled={pressed}
            className="w-full"
            onClick={() => act('game:next')}
          >
            {pressed ? `מחכים לשאר (${room.continued.length}/${room.players.filter((p) => p.connected).length})` : `הבנתי, יאללה! (${secs})`}
          </Button>
        )}
      </div>
    </Screen>
  );
}
