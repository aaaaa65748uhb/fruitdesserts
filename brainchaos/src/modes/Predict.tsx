import { motion } from 'framer-motion';
import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import type { PredictView, RoundView } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { OptionButton, Submitted, usePlayers, WaitingOn } from '../components/UI';
import { gameAction } from '../lib/store';
import { sfx } from '../lib/sound';
import { AvatarStack, NextBar, QuestionCard, useMe } from './common';

const COLORS = ['#b026ff', '#00e5ff', '#a3ff12', '#ffb800'];

export function Predict({ v, r }: { v: PredictView; r: RoundView }) {
  if (v.phase === 'pick') return <Pick v={v} r={r} />;
  if (v.phase === 'predict') return <Guess v={v} r={r} />;
  return <Reveal v={v} r={r} />;
}

function Pick({ v, r }: { v: PredictView; r: RoundView }) {
  return (
    <>
      <QuestionCard mode="predict" label="שלב 1 · מה אתם בוחרים?" big>
        {v.question}
      </QuestionCard>
      {v.myPick !== null ? (
        <Submitted text={`בחרתם: ${v.options[v.myPick]}`} />
      ) : (
        <div className={`grid gap-2 ${v.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {v.options.map((o, i) => (
            <OptionButton
              key={i}
              index={i}
              accent={COLORS[i]}
              className={v.options.length === 2 ? 'min-h-[110px] text-center text-xl' : ''}
              onClick={async () => (await gameAction('pick', { option: i })) && sfx.submit()}
            >
              {o}
            </OptionButton>
          ))}
        </div>
      )}
      <WaitingOn ids={r.waitingOn} label="עוד בוחרים:" />
    </>
  );
}

function Guess({ v, r }: { v: PredictView; r: RoundView }) {
  const players = usePlayers();
  const done = v.targets.filter((t) => v.myPredictions[t] !== undefined).length;
  return (
    <>
      <QuestionCard mode="predict" label={`שלב 2 · מה הם בחרו? (${done}/${v.targets.length})`}>
        {v.question}
      </QuestionCard>
      {v.targets.length === 0 && <Submitted text="אין לכם את מי לנחש הפעם 🤷" />}
      {v.targets.map((t, ti) => {
        const p = players.get(t);
        if (!p) return null;
        const guess = v.myPredictions[t];
        return (
          <motion.div
            key={t}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: ti * 0.1 }}
            className={`glass rounded-2xl p-3 ${guess !== undefined ? 'opacity-80' : ''}`}
          >
            <div className="mb-2 flex items-center gap-2">
              <Avatar avatar={p.avatar} size={34} />
              <span className="font-display text-lg">מה הבחירה של {p.name}?</span>
              {guess !== undefined && <span className="ms-auto text-lime">✓</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {v.options.map((o, i) => (
                <motion.button
                  key={i}
                  whileTap={{ scale: 0.9 }}
                  disabled={guess !== undefined}
                  onClick={async () => {
                    sfx.select();
                    await gameAction('predict', { target: t, option: i });
                  }}
                  className={`rounded-xl border-2 px-3 py-2 text-sm font-bold transition ${
                    guess === i ? 'text-white' : 'border-white/10 bg-white/[.06]'
                  } ${guess !== undefined && guess !== i ? 'opacity-40' : ''}`}
                  style={guess === i ? { borderColor: COLORS[i], background: `${COLORS[i]}33` } : undefined}
                >
                  {o}
                </motion.button>
              ))}
            </div>
          </motion.div>
        );
      })}
      {done === v.targets.length && v.targets.length > 0 && <Submitted text="כל הניחושים בפנים! 🔮" />}
      <WaitingOn ids={r.waitingOn} label="עוד מנחשים:" />
    </>
  );
}

function Reveal({ v, r }: { v: PredictView; r: RoundView }) {
  const rv = v.reveal!;
  const players = usePlayers();
  const me = useMe();
  const mine = rv.predictions.filter((p) => p.from === me);
  const right = mine.filter((p) => p.correct).length;
  useEffect(() => {
    if (right > 0) {
      sfx.point();
      if (right === mine.length && mine.length >= 2) confetti({ particleCount: 120, spread: 90, origin: { y: 0.3 } });
    } else if (mine.length) sfx.wrong();
  }, [right, mine.length]);
  return (
    <>
      <QuestionCard mode="predict">{v.question}</QuestionCard>
      {mine.length > 0 && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
          className="rounded-2xl bg-sun/15 p-3 text-center font-display text-2xl text-sun ring-2 ring-sun/60"
        >
          🔮 ניחשתם נכון {right} מתוך {mine.length}
        </motion.div>
      )}
      <div className="flex flex-col gap-2">
        {v.options.map((o, i) => {
          const pickers = Object.entries(rv.picks)
            .filter(([, x]) => x === i)
            .map(([id]) => id);
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 + i * 0.15 }}
              className="rounded-2xl border-2 p-3"
              style={{ borderColor: `${COLORS[i]}88`, background: `${COLORS[i]}14` }}
            >
              <div className="mb-1 flex justify-between font-bold">
                <span>{o}</span>
                <span className="font-display">{pickers.length}</span>
              </div>
              <AvatarStack ids={pickers} size={30} />
            </motion.div>
          );
        })}
      </div>
      <div className="glass rounded-2xl p-3 text-sm">
        <div className="mb-1 font-bold text-white/70">מי ניחש נכון את מי:</div>
        {Object.keys(rv.picks).map((to) => {
          const ok = rv.predictions.filter((p) => p.to === to && p.correct).map((p) => p.from);
          const all = rv.predictions.filter((p) => p.to === to).length;
          return (
            <div key={to} className="flex items-center gap-1.5 py-0.5">
              <Avatar avatar={players.get(to)!.avatar} size={20} />
              <span className="font-bold">{players.get(to)?.name}</span>
              <span className="text-white/50">
                · {ok.length}/{all} נכון
              </span>
              <span className="ms-auto">
                <AvatarStack ids={ok} size={18} />
              </span>
            </div>
          );
        })}
      </div>
      <NextBar r={r} />
    </>
  );
}
