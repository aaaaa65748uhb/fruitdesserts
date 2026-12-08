import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import type { DefendView, RoundView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { Button, Submitted, usePlayers, WaitingOn } from '../components/UI';
import { gameAction } from '../lib/store';
import { sfx } from '../lib/sound';
import { AvatarStack, Banner, NextBar, QuestionCard, useMe, WriteBox } from './common';

export function Defend({ v, r }: { v: DefendView; r: RoundView }) {
  if (v.phase === 'write')
    return (
      <>
        <QuestionCard mode="defend" label="הדעה שלכם (ואין לכם ברירה):" big>
          ״{v.myOpinion}״
        </QuestionCard>
        <WriteBox
          r={r}
          mine={v.myText}
          max={LIMITS.argument}
          rows={5}
          placeholder="כתבו טיעון משכנע, מצחיק או מטורף לגמרי…"
          action="write"
          doneText="הטיעון הוגש לבית המשפט ⚖️"
          hint={<Banner color="#ff2bd6">🎤 כל שחקן קיבל דעה אחרת. ההצבעה אנונימית — שכנעו את הקהל!</Banner>}
        />
      </>
    );
  if (v.phase === 'vote') return <Vote v={v} r={r} />;
  return <Reveal v={v} r={r} />;
}

function Vote({ v, r }: { v: DefendView; r: RoundView }) {
  const [sel, setSel] = useState<string | null>(null);
  if (v.entries.length < 2)
    return (
      <>
        <Submitted text="לא מספיק טיעונים להצבעה 😅" />
        <WaitingOn ids={r.waitingOn} />
      </>
    );
  return (
    <>
      <div className="text-center font-display text-2xl">איזה טיעון הכי טוב? 🏆</div>
      <div className="flex flex-col gap-2.5">
        {v.entries.map((e, i) => {
          const chosen = (v.myVote ?? sel) === e.id;
          return (
            <motion.button
              key={e.id}
              initial={{ opacity: 0, y: 30, rotate: i % 2 ? 2 : -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0, scale: chosen ? 1.02 : 1 }}
              transition={{ delay: i * 0.1, type: 'spring', stiffness: 240, damping: 20 }}
              disabled={e.isMine || !!v.myVote}
              onClick={() => {
                sfx.select();
                setSel(e.id);
              }}
              className={`rounded-3xl border-2 p-4 text-start transition ${
                chosen ? 'border-hot bg-hot/20 shadow-[0_0_24px_rgba(255,43,214,.45)]' : 'border-white/10 bg-white/[.05]'
              } ${e.isMine ? 'opacity-60' : ''}`}
            >
              <div className="mb-1 text-sm font-bold text-hot">
                ״{e.opinion}״ {e.isMine && <span className="rounded-full bg-white/15 px-2 text-white">שלכם</span>}
              </div>
              <div dir="auto" className="text-[17px] leading-relaxed">
                {e.text}
              </div>
            </motion.button>
          );
        })}
      </div>
      {v.myVote ? (
        <Submitted text="ההצבעה נקלטה" />
      ) : (
        <Button variant="lime" big disabled={!sel} onClick={async () => (await gameAction('vote', { entryId: sel })) && sfx.submit()}>
          הצבעה לטיעון הזה 🗳️
        </Button>
      )}
      <WaitingOn ids={r.waitingOn} label="עוד מצביעים:" />
    </>
  );
}

function Reveal({ v, r }: { v: DefendView; r: RoundView }) {
  const rv = v.reveal!;
  const players = usePlayers();
  const me = useMe();
  const sorted = [...rv.entries].sort((a, b) => b.votes.length - a.votes.length);
  const max = sorted[0]?.votes.length ?? 0;
  useEffect(() => {
    const won = sorted.some((e) => e.authorId === me && e.votes.length === max && max > 0);
    if (won) {
      sfx.fanfare();
      confetti({ particleCount: 150, spread: 100, origin: { y: 0.3 } });
    } else sfx.point();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="text-center font-display text-2xl">⚖️ פסק הדין</div>
      {sorted.length === 0 && <Submitted text="אף אחד לא כתב טיעון 🙈" />}
      <div className="flex flex-col gap-2.5">
        {sorted.map((e, i) => {
          const a = players.get(e.authorId);
          const win = e.votes.length === max && max > 0;
          return (
            <motion.div
              key={e.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: (sorted.length - i) * 0.35, type: 'spring', stiffness: 220, damping: 16 }}
              className={`rounded-3xl p-4 ${win ? 'bg-sun/15 ring-2 ring-sun' : 'glass'}`}
            >
              <div className="mb-1 flex items-center gap-2">
                {a && <Avatar avatar={a.avatar} size={32} />}
                <span className="font-display text-lg">{a?.name}</span>
                {win && <span className="text-2xl">👑</span>}
                <span className="ms-auto font-display text-2xl">{e.votes.length}</span>
              </div>
              <div className="text-sm font-bold text-hot">״{e.opinion}״</div>
              <div dir="auto" className="mt-1 leading-relaxed text-white/90">
                {e.text}
              </div>
              <div className="mt-2">
                <AvatarStack ids={e.votes} size={22} />
              </div>
            </motion.div>
          );
        })}
      </div>
      <NextBar r={r} />
    </>
  );
}
