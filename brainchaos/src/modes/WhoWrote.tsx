import { motion } from 'framer-motion';
import { useEffect } from 'react';
import type { RoundView, WhoWroteView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { Submitted, usePlayers, WaitingOn } from '../components/UI';
import { gameAction } from '../lib/store';
import { sfx } from '../lib/sound';
import { Banner, NextBar, PlayerPicker, QuestionCard, useMe, WriteBox } from './common';

export function WhoWrote({ v, r }: { v: WhoWroteView; r: RoundView }) {
  if (v.phase === 'write')
    return (
      <>
        <QuestionCard mode="whoWrote" big>
          {v.prompt}
        </QuestionCard>
        <Banner color="#00e5ff">🤫 התשובה אנונימית… בינתיים. נסו לכתוב בסגנון שלא יסגיר אתכם — או דווקא כן.</Banner>
        <WriteBox r={r} mine={v.myAnswer} max={LIMITS.answer} placeholder="התשובה הכי מצחיקה שלכם…" action="answer" doneText="התשובה בפנים! 🕵️" />
      </>
    );
  return <Guess v={v} r={r} />;
}

function Guess({ v, r }: { v: WhoWroteView; r: RoundView }) {
  const me = useMe();
  const players = usePlayers();
  const reveal = v.phase === 'stepReveal' ? v.stepReveal : null;
  const author = reveal ? players.get(reveal.authorId) : null;
  const myGuessRight = reveal && v.myGuess === reveal.authorId;
  useEffect(() => {
    if (!reveal || v.current?.isMine) return;
    if (v.myGuess) myGuessRight ? sfx.point() : sfx.wrong();
  }, [reveal, myGuessRight, v.myGuess, v.current?.isMine]);

  return (
    <>
      <div className="text-center text-sm font-bold text-white/60">{v.prompt}</div>
      <div className="flex justify-center gap-1">
        {Array.from({ length: v.totalSteps }, (_, i) => (
          <span key={i} className={`h-1.5 w-6 rounded-full ${i < v.step ? 'bg-cyan' : i === v.step ? 'bg-white' : 'bg-white/20'}`} />
        ))}
      </div>
      <motion.div
        key={v.step}
        initial={{ rotateY: -90, opacity: 0 }}
        animate={{ rotateY: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 140, damping: 14 }}
        className="relative rounded-3xl bg-gradient-to-br from-cyan/25 to-[#3b82f6]/20 p-6 text-center ring-2 ring-cyan/50"
      >
        <span className="absolute right-4 top-1 font-display text-6xl text-cyan/30">״</span>
        <div dir="auto" className="font-display text-3xl leading-snug">
          {v.current?.text}
        </div>
        <span className="absolute bottom-[-18px] left-4 font-display text-6xl text-cyan/30">״</span>
      </motion.div>

      {reveal && author ? (
        <>
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.2 }}
            className="flex items-center justify-center gap-3"
          >
            <Avatar avatar={author.avatar} size={64} />
            <div>
              <div className="text-sm text-white/60">נכתב על ידי</div>
              <div className="font-display text-3xl text-lime">{author.name}</div>
            </div>
          </motion.div>
          <div className="glass flex flex-col gap-1 rounded-2xl p-3">
            {reveal.guesses.map((g, i) => (
              <motion.div
                key={g.playerId}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.12 }}
                className="flex items-center gap-2"
              >
                <Avatar avatar={players.get(g.playerId)!.avatar} size={22} />
                <span className="font-bold">{players.get(g.playerId)?.name}</span>
                <span className="text-white/50">🤔</span>
                <span className={g.guess === reveal.authorId ? 'font-bold text-lime' : 'text-white/70'}>
                  {g.guess ? players.get(g.guess)?.name : '—'} {g.guess === reveal.authorId ? '✓ +100' : g.guess ? '✗' : ''}
                </span>
              </motion.div>
            ))}
          </div>
          <NextBar r={r} />
        </>
      ) : v.current?.isMine ? (
        <>
          <Banner color="#ff2bd6" pulse>
            😇 זו התשובה שלכם! תעשו פרצוף תמים…
          </Banner>
          <WaitingOn ids={r.waitingOn} label="מנחשים עכשיו:" />
        </>
      ) : v.myGuess ? (
        <>
          <Submitted text={`ניחשתם: ${players.get(v.myGuess)?.name}`} />
          <WaitingOn ids={r.waitingOn} />
        </>
      ) : (
        <>
          <div className="font-display text-xl">מי כתב את זה?</div>
          <PlayerPicker
            ids={v.candidates.filter((c) => c !== me)}
            selected={null}
            onPick={async (id) => {
              if (await gameAction('guess', { playerId: id })) sfx.submit();
            }}
          />
          <WaitingOn ids={r.waitingOn} />
        </>
      )}
    </>
  );
}
