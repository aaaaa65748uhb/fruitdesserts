import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import type { RoundView, WrongQuestionView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { Button, Chat, Submitted, usePlayers, WaitingOn } from '../components/UI';
import { gameAction } from '../lib/store';
import { sfx } from '../lib/sound';
import { AvatarStack, Banner, NextBar, QuestionCard, useMe, WriteBox } from './common';

export function WrongQuestion({ v, r }: { v: WrongQuestionView; r: RoundView }) {
  if (v.phase === 'answer')
    return (
      <>
        <QuestionCard mode="wrongQuestion" label="השאלה שלכם" big>
          {v.myQuestion}
        </QuestionCard>
        <Banner color="#a3ff12">🎭 אחד מכם קיבל שאלה קצת אחרת — ואף אחד לא יודע מי. ענו קצר.</Banner>
        <WriteBox r={r} mine={v.myAnswer} max={LIMITS.shortAnswer} rows={1} placeholder="תשובה קצרה…" action="answer" doneText="נענה! עכשיו נראה מי חשוד…" />
      </>
    );
  if (v.phase === 'vote') return <Vote v={v} r={r} />;
  return <Reveal v={v} r={r} />;
}

function AnswerList({ v, selected, onPick, votesFor }: { v: WrongQuestionView; selected?: string | null; onPick?: (id: string) => void; votesFor?: (id: string) => string[] }) {
  const players = usePlayers();
  const me = useMe();
  return (
    <div className="flex flex-col gap-2">
      {v.answers.map((a, i) => {
        const p = players.get(a.playerId);
        if (!p) return null;
        const sel = selected === a.playerId;
        const isImp = v.reveal?.impostorId === a.playerId;
        return (
          <motion.button
            key={a.playerId}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0, scale: sel ? 1.02 : 1 }}
            transition={{ delay: i * 0.08, type: 'spring', stiffness: 300, damping: 22 }}
            disabled={!onPick || a.playerId === me}
            onClick={() => {
              sfx.select();
              onPick?.(a.playerId);
            }}
            className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-start transition ${
              isImp ? 'border-hot bg-hot/20' : sel ? 'border-lime bg-lime/15' : 'border-white/10 bg-white/[.05]'
            }`}
          >
            <Avatar avatar={p.avatar} size={40} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white/60">
                {p.name}
                {a.playerId === me && ' (אתם)'}
              </div>
              <div dir="auto" className="text-lg font-bold leading-snug">
                {a.text || <span className="text-white/40">🤐 לא ענה</span>}
              </div>
            </div>
            {votesFor && <AvatarStack ids={votesFor(a.playerId)} size={20} />}
          </motion.button>
        );
      })}
    </div>
  );
}

function Vote({ v, r }: { v: WrongQuestionView; r: RoundView }) {
  const [sel, setSel] = useState<string | null>(null);
  const players = usePlayers();
  return (
    <>
      <QuestionCard mode="wrongQuestion" label="השאלה שרוב הקבוצה קיבלה:">
        {v.realQuestion}
      </QuestionCard>
      {v.myQuestion !== v.realQuestion && (
        <Banner color="#ff2bd6" pulse>
          😱 רגע… זו לא השאלה שאתם קיבלתם! אתם המתחזים. תשתלבו!
        </Banner>
      )}
      <AnswerList v={v} selected={v.myVote ?? sel} onPick={v.myVote ? undefined : setSel} />
      {v.myVote ? (
        <Submitted text={`הצבעתם נגד ${players.get(v.myVote)?.name}`} />
      ) : (
        <Button variant="lime" disabled={!sel} onClick={async () => (await gameAction('vote', { suspect: sel })) && sfx.submit()}>
          {sel ? `${players.get(sel)?.name} המתחזה! 🎯` : 'בחרו מי לדעתכם המתחזה'}
        </Button>
      )}
      <Chat messages={v.chat} enabled compact />
      <WaitingOn ids={r.waitingOn} label="עוד מתלבטים:" />
    </>
  );
}

function Reveal({ v, r }: { v: WrongQuestionView; r: RoundView }) {
  const rv = v.reveal!;
  const players = usePlayers();
  const me = useMe();
  const imp = players.get(rv.impostorId);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      setShow(true);
      const iWasRight = rv.votes.some((x) => x.playerId === me && x.suspect === rv.impostorId);
      const iEscaped = me === rv.impostorId && !rv.caught;
      if (iWasRight || iEscaped) {
        sfx.point();
        confetti({ particleCount: 90, spread: 80, origin: { y: 0.35 }, colors: ['#a3ff12', '#00e5ff', '#b026ff'] });
      } else sfx.wrong();
    }, 1400);
    return () => clearTimeout(t);
  }, [rv, me]);
  return (
    <>
      <QuestionCard mode="wrongQuestion" label="השאלה של כולם:">
        {v.realQuestion}
      </QuestionCard>
      {show && imp ? (
        <motion.div
          initial={{ scale: 0.3, rotate: 15, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 12 }}
          className={`rounded-3xl p-4 text-center ${rv.caught ? 'bg-lime/15 ring-2 ring-lime' : 'bg-hot/15 ring-2 ring-hot'}`}
        >
          <div className="flex items-center justify-center gap-3">
            <Avatar avatar={imp.avatar} size={64} />
            <div className="text-start">
              <div className="text-sm text-white/70">המתחזה:</div>
              <div className="font-display text-3xl">{imp.name}</div>
              <div className={`font-bold ${rv.caught ? 'text-lime' : 'text-hot'}`}>{rv.caught ? '🎯 נתפס!' : '🎭 לא נתפס!'}</div>
            </div>
          </div>
          <div className="mt-3 rounded-2xl bg-black/30 p-2 text-sm">
            <div className="text-white/60">השאלה שקיבל המתחזה:</div>
            <div className="font-bold">״{rv.impostorQuestion}״</div>
          </div>
        </motion.div>
      ) : (
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1 }} className="py-6 text-center font-display text-2xl">
          🥁 ומי המתחזה…
        </motion.div>
      )}
      <AnswerList v={v} votesFor={(id) => rv.votes.filter((x) => x.suspect === id).map((x) => x.playerId)} />
      <NextBar r={r} />
    </>
  );
}
