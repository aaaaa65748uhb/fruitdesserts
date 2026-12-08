import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { MindControlView, RoundView } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { Button, Chat, OptionButton, Submitted, usePlayers, WaitingOn } from '../components/UI';
import { gameAction, useClient } from '../lib/store';
import { sfx } from '../lib/sound';
import { AvatarStack, Banner, NextBar, PlayerPicker, QuestionCard, useMe } from './common';
import confetti from 'canvas-confetti';

const LETTERS = ['א', 'ב', 'ג', 'ד'];

export function MindControl({ v, r }: { v: MindControlView; r: RoundView }) {
  if (v.phase === 'discuss') return <Discuss v={v} r={r} />;
  if (v.phase === 'vote') return <Vote v={v} r={r} />;
  return <Reveal v={v} r={r} />;
}

function Discuss({ v, r }: { v: MindControlView; r: RoundView }) {
  return (
    <>
      {v.isController ? (
        <Banner color="#ff2bd6" pulse>
          🧠 אתם השולטים במוח! בלי שאף אחד ישים לב, גרמו לכולם לבחור:
          <div className="mt-1 font-display text-2xl text-white">״{v.options[v.secretTarget!]}״</div>
        </Banner>
      ) : (
        <Banner color="#00e5ff">🕵️ מישהו כאן קיבל משימה סודית לשלוט בכם. מי דוחף תשובה בצורה חשודה?</Banner>
      )}
      <QuestionCard mode="mindControl">{v.question}</QuestionCard>
      <div className="grid grid-cols-2 gap-2">
        {v.options.map((o, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 * i }}
            className={`rounded-2xl border-2 px-3 py-2.5 text-[15px] font-bold leading-snug ${
              v.isController && v.secretTarget === i ? 'border-hot bg-hot/15' : 'border-white/10 bg-white/[.05]'
            }`}
          >
            <span className="me-1 font-display text-cyan">{LETTERS[i]}.</span>
            {o}
          </motion.div>
        ))}
      </div>
      <Chat messages={v.chat} enabled />
      <Button variant={r.done ? 'ghost' : 'primary'} disabled={r.done} onClick={() => gameAction('readyToVote')}>
        {r.done ? '✓ מחכים שכולם יסיימו לדבר…' : 'סיימתי לדבר — להצבעה 🗳️'}
      </Button>
      <WaitingOn ids={r.waitingOn} label="עוד מדברים:" />
    </>
  );
}

function Vote({ v, r }: { v: MindControlView; r: RoundView }) {
  const me = useMe();
  const players = useClient((s) => s.room?.players ?? []);
  const [opt, setOpt] = useState<number | null>(null);
  const [sus, setSus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (v.myOption !== null)
    return (
      <>
        <Submitted text="ההצבעה נקלטה!">
          <div className="text-white/75">
            בחרתם ״{v.options[v.myOption]}״ וחשדתם ב־{players.find((p) => p.id === v.mySuspect)?.name}
          </div>
        </Submitted>
        <Chat messages={v.chat} enabled compact />
        <WaitingOn ids={r.waitingOn} />
      </>
    );
  return (
    <>
      <QuestionCard mode="mindControl" label="1. מה התשובה שלכם?">
        {v.question}
      </QuestionCard>
      {v.isController && <Banner color="#ff2bd6">🤫 גם אתם מצביעים — בשביל ההסוואה</Banner>}
      <div className="flex flex-col gap-2">
        {v.options.map((o, i) => (
          <OptionButton key={i} index={i} selected={opt === i} onClick={() => setOpt(i)}>
            <span className="me-2 font-display text-cyan">{LETTERS[i]}.</span>
            {o}
          </OptionButton>
        ))}
      </div>
      <div className="mt-1 font-display text-xl">2. מי לדעתכם השולט במוח?</div>
      <PlayerPicker ids={players.filter((p) => p.id !== me && !p.spectating).map((p) => p.id)} selected={sus} onPick={setSus} />
      <Button
        variant="lime"
        big
        disabled={opt === null || !sus || busy}
        onClick={async () => {
          setBusy(true);
          if (await gameAction('vote', { option: opt, suspect: sus })) sfx.submit();
          setBusy(false);
        }}
      >
        נעילת הצבעה 🔒
      </Button>
      <Chat messages={v.chat} enabled compact />
      <WaitingOn ids={r.waitingOn} />
    </>
  );
}

function Reveal({ v, r }: { v: MindControlView; r: RoundView }) {
  const rv = v.reveal!;
  const players = usePlayers();
  const me = useMe();
  const [stage, setStage] = useState(0);
  const ctrl = players.get(rv.controllerId);
  useEffect(() => {
    const t1 = setTimeout(() => setStage(1), 1600);
    const t2 = setTimeout(() => {
      setStage(2);
      if (rv.caught) {
        sfx.point();
        if (rv.accusations.some((a) => a.playerId === me && a.suspect === rv.controllerId)) confetti({ particleCount: 80, spread: 70, origin: { y: 0.4 } });
      } else sfx.wrong();
    }, 3400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [rv, me]);
  return (
    <>
      <QuestionCard mode="mindControl">{v.question}</QuestionCard>
      <div className="flex flex-col gap-2">
        {v.options.map((o, i) => {
          const voters = rv.optionVotes.filter((x) => x.option === i && x.playerId !== rv.controllerId).map((x) => x.playerId);
          const isTarget = stage >= 1 && i === rv.target;
          return (
            <motion.div
              key={i}
              layout
              className={`rounded-2xl border-2 p-3 transition-colors ${isTarget ? 'border-hot bg-hot/20' : 'border-white/10 bg-white/[.05]'}`}
              animate={isTarget ? { scale: [1, 1.05, 1] } : {}}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">
                  {isTarget && '🎯 '}
                  {o}
                </span>
                <span className="font-display text-xl">{voters.length}</span>
              </div>
              <AvatarStack ids={voters} />
            </motion.div>
          );
        })}
      </div>
      {stage >= 2 && ctrl && (
        <motion.div
          initial={{ rotateY: 180, opacity: 0, scale: 0.6 }}
          animate={{ rotateY: 0, opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 12 }}
          className={`flex items-center gap-4 rounded-3xl p-4 ${rv.caught ? 'bg-lime/15 ring-2 ring-lime' : 'bg-hot/15 ring-2 ring-hot'}`}
        >
          <Avatar avatar={ctrl.avatar} size={72} />
          <div>
            <div className="text-sm text-white/70">השולט במוח היה…</div>
            <div className="font-display text-3xl">{ctrl.name}</div>
            <div className={`font-bold ${rv.caught ? 'text-lime' : 'text-hot'}`}>
              {rv.caught ? '🚨 נתפס!' : '🥷 לא נתפס!'} · שלט ב־{rv.controlled} מוחות
            </div>
          </div>
        </motion.div>
      )}
      {stage >= 2 && (
        <div className="glass rounded-2xl p-3 text-sm">
          <div className="mb-1 font-bold text-white/70">מי חשד במי:</div>
          <div className="flex flex-col gap-1">
            {rv.accusations
              .filter((a) => a.playerId !== rv.controllerId)
              .map((a) => (
                <div key={a.playerId} className="flex items-center gap-1.5">
                  <Avatar avatar={players.get(a.playerId)!.avatar} size={20} />
                  <span>{players.get(a.playerId)?.name}</span>
                  <span className="text-white/50">←</span>
                  <span className={a.suspect === rv.controllerId ? 'font-bold text-lime' : 'text-white/70'}>
                    {a.suspect ? players.get(a.suspect)?.name : 'לא הצביע'} {a.suspect === rv.controllerId ? '✓' : ''}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
      <NextBar r={r} />
    </>
  );
}
