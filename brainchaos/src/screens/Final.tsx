import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Avatar } from '../components/Avatar';
import { Button, CountUp, Screen, usePlayers } from '../components/UI';
import { act, leaveRoom, useClient, useStageRoom } from '../lib/store';
import { sfx } from '../lib/sound';

function fireworks() {
  const end = Date.now() + 3500;
  const colors = ['#b026ff', '#00e5ff', '#a3ff12', '#ff2bd6', '#ffb800'];
  (function frame() {
    confetti({ particleCount: 5, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors });
    confetti({ particleCount: 5, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  setTimeout(() => confetti({ particleCount: 200, spread: 140, startVelocity: 45, origin: { y: 0.35 }, colors }), 600);
}

export function Final() {
  const room = useStageRoom('final');
  const f = room.final!;
  const players = usePlayers();
  const isHost = room.hostId === room.you;
  const [stage, setStage] = useState(0);
  const podium = f.ranking.slice(0, 3);
  const winner = players.get(f.ranking[0]?.playerId);
  const myRank = f.ranking.find((r) => r.playerId === room.you)?.rank;

  useEffect(() => {
    const ts = [
      setTimeout(() => setStage(1), 700), // 3rd
      setTimeout(() => setStage(2), 1600), // 2nd
      setTimeout(() => {
        setStage(3); // winner
        sfx.fanfare();
        fireworks();
      }, 2800),
      setTimeout(() => setStage(4), 4300),
    ];
    return () => ts.forEach(clearTimeout);
  }, []);

  // podium order visually: 2nd, 1st, 3rd
  const slots = [
    { r: podium[1], h: 'h-28', place: 2, show: stage >= 2, color: 'from-[#c9d3ff] to-[#7d8bc7]' },
    { r: podium[0], h: 'h-40', place: 1, show: stage >= 3, color: 'from-[#ffe15a] to-[#ff9d00]' },
    { r: podium[2], h: 'h-20', place: 3, show: stage >= 1, color: 'from-[#ffb07a] to-[#c2551a]' },
  ];

  return (
    <Screen k="final" className="gap-5 pb-10 pt-16">
      <motion.h1
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="text-center font-display text-5xl text-gradient"
      >
        טקס הניצחון
      </motion.h1>

      {stage >= 3 && winner && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center text-xl font-bold">
          🏆 אלופי BrainChaos: <span className="text-sun">{winner.name}</span>
        </motion.div>
      )}

      {/* podium */}
      <div className="mt-4 flex items-end justify-center gap-2">
        {slots.map((s) => {
          const p = s.r ? players.get(s.r.playerId) : null;
          return (
            <div key={s.place} className="flex w-1/3 flex-col items-center">
              {p && s.show && (
                <motion.div
                  initial={{ y: -200, opacity: 0, scale: 0.4 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 180, damping: 13 }}
                  className="flex flex-col items-center"
                >
                  {s.place === 1 && (
                    <motion.div className="text-4xl" animate={{ rotate: [0, -10, 10, 0], y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
                      👑
                    </motion.div>
                  )}
                  <motion.div animate={s.place === 1 ? { y: [0, -6, 0] } : {}} transition={{ repeat: Infinity, duration: 1.2 }}>
                    <Avatar avatar={p.avatar} size={s.place === 1 ? 88 : 64} />
                  </motion.div>
                  <div className="mt-1 max-w-full truncate text-center font-bold">{p.name}</div>
                  <div className="font-display text-lg text-white/80">
                    <CountUp to={s.r!.score} duration={1.5} />
                  </div>
                </motion.div>
              )}
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: 0.2 + (3 - s.place) * 0.1, type: 'spring', stiffness: 120, damping: 16 }}
                style={{ originY: 1 }}
                className={`mt-2 w-full rounded-t-2xl bg-gradient-to-b ${s.color} ${s.h} grid place-items-start justify-center pt-2 font-display text-4xl text-void/80`}
              >
                {s.r ? s.place : ''}
              </motion.div>
            </div>
          );
        })}
      </div>

      {stage >= 4 && (
        <>
          {myRank && myRank > 3 && (
            <div className="text-center text-white/70">סיימתם במקום ה-{myRank}. בפעם הבאה זה שלכם 💪</div>
          )}
          {f.awards.length > 0 && (
            <div>
              <h2 className="mb-2 font-display text-2xl">🎖️ פרסים מיוחדים</h2>
              <div className="grid grid-cols-2 gap-2">
                {f.awards.map((a, i) => {
                  const p = players.get(a.playerId);
                  return (
                    <motion.div
                      key={a.title}
                      initial={{ rotateY: 180, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ delay: i * 0.2, duration: 0.6 }}
                      className="glass flex flex-col items-center gap-1 rounded-2xl p-3 text-center"
                    >
                      <div className="text-3xl">{a.emoji}</div>
                      <div className="font-display text-[15px] leading-tight text-cyan">{a.title}</div>
                      {p && (
                        <div className="flex items-center gap-1 font-bold">
                          <Avatar avatar={p.avatar} size={22} />
                          {p.name}
                        </div>
                      )}
                      <div className="text-xs text-white/60">{a.description}</div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {f.ranking.slice(3).map((r, i) => {
              const p = players.get(r.playerId);
              return p ? (
                <motion.div
                  key={r.playerId}
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.08 }}
                  className="glass flex items-center gap-3 rounded-2xl p-2"
                >
                  <span className="w-6 text-center font-display text-xl text-white/60">{r.rank}</span>
                  <Avatar avatar={p.avatar} size={34} />
                  <span className="flex-1 font-bold">{p.name}</span>
                  <span className="font-display text-lg">{r.score.toLocaleString('he-IL')}</span>
                </motion.div>
              ) : null;
            })}
          </div>

          <div className="mt-2 flex flex-col gap-2">
            {isHost ? (
              <Button big variant="lime" className="shine" onClick={() => act('game:rematch')}>
                🔁 משחק חוזר — אותו חדר
              </Button>
            ) : (
              <div className="glass rounded-2xl p-3 text-center text-white/70">מחכים שהמארח יפתח משחק חוזר…</div>
            )}
            <Button variant="ghost" onClick={() => confirm('לצאת מהחדר?') && leaveRoom()}>
              🚪 יציאה
            </Button>
          </div>
        </>
      )}
    </Screen>
  );
}
