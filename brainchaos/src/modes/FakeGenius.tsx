import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import type { FakeGeniusView, RoundView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { OptionButton, Submitted, usePlayers, WaitingOn } from '../components/UI';
import { gameAction } from '../lib/store';
import { sfx } from '../lib/sound';
import { AvatarStack, Banner, NextBar, QuestionCard, useMe, WriteBox } from './common';

export function FakeGenius({ v, r }: { v: FakeGeniusView; r: RoundView }) {
  if (v.phase === 'write')
    return (
      <>
        <QuestionCard mode="fakeGenius" label="שאלת טריוויה מוזרה" big>
          {v.question}
        </QuestionCard>
        <WriteBox
          r={r}
          mine={v.myFake}
          max={LIMITS.shortAnswer}
          rows={1}
          placeholder="המציאו תשובה שקרית אמינה…"
          action="fake"
          doneText="השקר נשתל 😈"
          hint={<Banner color="#00e5ff">🤥 כתבו תשובה מזויפת שתגרום לחברים להאמין שהיא האמת</Banner>}
        />
      </>
    );
  if (v.phase === 'choose')
    return (
      <>
        <QuestionCard mode="fakeGenius">{v.question}</QuestionCard>
        <div className="text-center font-display text-xl">איזו תשובה היא האמת? 🧐</div>
        {v.myChoice ? (
          <Submitted text={`בחרתם: ${v.options.find((o) => o.id === v.myChoice)?.text}`} />
        ) : (
          <div className="flex flex-col gap-2">
            {v.options.map((o, i) => (
              <OptionButton
                key={o.id}
                index={i}
                accent="#a3ff12"
                disabled={o.isMine}
                onClick={async () => (await gameAction('choose', { optionId: o.id })) && sfx.submit()}
              >
                <span dir="auto">{o.text}</span>
                {o.isMine && <span className="ms-2 rounded-full bg-white/15 px-2 text-xs">השקר שלכם</span>}
              </OptionButton>
            ))}
          </div>
        )}
        <WaitingOn ids={r.waitingOn} label="עוד מתלבטים:" />
      </>
    );
  return <Reveal v={v} r={r} />;
}

/** Fibbage-style reveal: lies one by one, the truth last */
function Reveal({ v, r }: { v: FakeGeniusView; r: RoundView }) {
  const rv = v.reveal!;
  const players = usePlayers();
  const me = useMe();
  const order = useMemo(() => {
    const chosenLies = rv.options.filter((o) => !o.isTruth && o.choosers.length > 0);
    const truth = rv.options.find((o) => o.isTruth)!;
    return [...chosenLies, truth];
  }, [rv]);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= order.length) return;
    const cur = order[step];
    if (cur.isTruth) {
      sfx.reveal();
      if (cur.choosers.includes(me)) confetti({ particleCount: 110, spread: 80, origin: { y: 0.4 }, colors: ['#a3ff12', '#00e5ff'] });
    } else sfx.wrong();
    const t = setTimeout(() => setStep((s) => s + 1), 2300);
    return () => clearTimeout(t);
  }, [step, order, me]);
  const cur = order[Math.min(step, order.length - 1)];

  return (
    <>
      <QuestionCard mode="fakeGenius">{v.question}</QuestionCard>
      <AnimatePresence mode="wait">
        <motion.div
          key={cur.id}
          initial={{ rotateY: 90, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          exit={{ rotateY: -90, opacity: 0 }}
          transition={{ duration: 0.4 }}
          className={`rounded-3xl p-5 text-center ${cur.isTruth ? 'bg-lime/15 ring-2 ring-lime' : 'bg-hot/15 ring-2 ring-hot'}`}
        >
          <div dir="auto" className="font-display text-3xl">
            {cur.text}
          </div>
          <div className="mt-3 flex flex-col items-center gap-1">
            <div className="text-sm text-white/60">{cur.isTruth ? 'מצאו את האמת:' : 'נפלו בפח:'}</div>
            {cur.choosers.length ? <AvatarStack ids={cur.choosers} size={34} /> : <div className="text-white/50">אף אחד 😬</div>}
          </div>
          <motion.div
            initial={{ scale: 3, opacity: 0, rotate: -20 }}
            animate={{ scale: 1, opacity: 1, rotate: -8 }}
            transition={{ delay: 1, type: 'spring', stiffness: 300, damping: 14 }}
            className={`mx-auto mt-3 w-fit rounded-xl border-4 px-4 py-1 font-display text-2xl ${
              cur.isTruth ? 'border-lime text-lime' : 'border-hot text-hot'
            }`}
          >
            {cur.isTruth
              ? '✅ האמת!'
              : cur.house
                ? '🏠 שקר של המשחק'
                : `🤥 שקר של ${cur.authors.map((a) => players.get(a)?.name).join(' ו')}`}
          </motion.div>
        </motion.div>
      </AnimatePresence>
      <div className="flex justify-center gap-1.5">
        {order.map((o, i) => (
          <span key={o.id} className={`h-2 w-2 rounded-full ${i <= step ? (o.isTruth ? 'bg-lime' : 'bg-hot') : 'bg-white/20'}`} />
        ))}
      </div>
      {step >= order.length - 1 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }} className="glass rounded-2xl p-3 text-sm">
          <div className="mb-1 font-bold text-white/70">כל התשובות:</div>
          {rv.options.map((o) => (
            <div key={o.id} className="flex items-center gap-2 py-0.5">
              <span className={o.isTruth ? 'font-bold text-lime' : 'text-white/80'}>
                {o.isTruth ? '✅' : '❌'} {o.text}
              </span>
              <span className="ms-auto text-xs text-white/50">{o.house ? 'המשחק' : o.authors.map((a) => players.get(a)?.name).join(', ')}</span>
            </div>
          ))}
        </motion.div>
      )}
      <NextBar r={r} />
    </>
  );
}
