import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { Avatar as AvatarT } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { MODES } from '../../shared/modes';
import { Avatar, randomAvatar } from '../components/Avatar';
import { AvatarBuilder } from '../components/AvatarBuilder';
import { Button, Card, Screen } from '../components/UI';
import { codeFromUrl, createRoom, emit, joinRoom, loadProfile, saveProfile, toast, useClient } from '../lib/store';
import { sfx } from '../lib/sound';

export function Logo({ small }: { small?: boolean }) {
  return (
    <div className="flex flex-col items-center" dir="ltr">
      <motion.div
        initial={{ scale: 0.4, rotate: -10, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 12 }}
        className={`whitespace-nowrap font-display leading-none ${small ? 'text-4xl' : 'text-[3.4rem]'}`}
      >
        <span className="glitch text-gradient" data-text="BRAIN">
          BRAIN
        </span>
        <span className="glitch ms-2 text-lime drop-shadow-[0_0_18px_rgba(163,255,18,.6)]" data-text="CHAOS">
          CHAOS
        </span>
      </motion.div>
    </div>
  );
}

export function Home() {
  const kicked = useClient((s) => s.kicked);
  const connected = useClient((s) => s.connected);
  const urlCode = codeFromUrl();
  const saved = loadProfile();
  const [name, setName] = useState(saved?.name ?? '');
  const [avatar, setAvatar] = useState<AvatarT>(saved?.avatar ?? randomAvatar());
  const [code, setCode] = useState(urlCode ?? '');
  const [mode, setMode] = useState<'menu' | 'join'>(urlCode ? 'join' : 'menu');
  const [busy, setBusy] = useState(false);
  const [roomInfo, setRoomInfo] = useState<{ players: number; stage: string } | null>(null);

  useEffect(() => {
    if (code.length === 6 && connected) {
      emit<{ players: number; stage: string }>('room:check', { code }).then((r) => setRoomInfo(r.ok ? r.data! : null));
    } else setRoomInfo(null);
  }, [code, connected]);

  const validName = name.trim().length > 0;

  async function go(kind: 'create' | 'join') {
    if (!validName) {
      toast('קודם בחרו כינוי 😉', 'error');
      sfx.error();
      return;
    }
    setBusy(true);
    saveProfile({ name: name.trim(), avatar });
    const r = kind === 'create' ? await createRoom(name.trim(), avatar) : await joinRoom(code, name.trim(), avatar);
    setBusy(false);
    if (!r.ok) {
      toast(r.error || 'משהו השתבש', 'error');
      sfx.error();
    } else sfx.submit();
  }

  return (
    <Screen k="home" className="items-stretch gap-5 pb-8 pt-20">
      <div className="flex flex-col items-center gap-2">
        <Logo />
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="text-center text-lg text-white/75">
          משחק המסיבה שישבור לכם את המוח 🧠💥
        </motion.p>
        <div className="flex gap-1.5 text-2xl">
          {Object.values(MODES).map((m, i) => (
            <motion.span
              key={m.id}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: [0, -6, 0], opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.08, y: { repeat: Infinity, duration: 2.4, delay: i * 0.3 } }}
            >
              {m.emoji}
            </motion.span>
          ))}
        </div>
      </div>

      {kicked && <div className="rounded-2xl bg-[#ff3b5c]/20 p-3 text-center text-sm">המארח הוציא אתכם מהחדר. אפשר להצטרף לחדר אחר.</div>}

      <Card neon className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <motion.div
            key={JSON.stringify(avatar)}
            initial={{ scale: 0.7, rotate: -15 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 12 }}
          >
            <Avatar avatar={avatar} size={78} />
          </motion.div>
          <div className="flex-1">
            <label className="mb-1 block text-sm font-bold text-white/60">הכינוי שלכם</label>
            <input
              dir="auto"
              value={name}
              maxLength={LIMITS.nameMax}
              onChange={(e) => setName(e.target.value)}
              placeholder="למשל: מלך הבמבה"
              className="w-full rounded-2xl border-2 border-white/15 bg-black/40 px-4 py-3 text-xl font-bold outline-none focus:border-cyan"
            />
          </div>
        </div>
        <AvatarBuilder value={avatar} onChange={setAvatar} />
      </Card>

      <AnimatePresence mode="wait">
        {mode === 'menu' ? (
          <motion.div key="menu" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex flex-col gap-3">
            <Button big className="shine" disabled={busy || !connected} onClick={() => go('create')}>
              🚀 יצירת חדר חדש
            </Button>
            <Button big variant="cyan" disabled={busy} onClick={() => setMode('join')}>
              🔑 הצטרפות עם קוד
            </Button>
          </motion.div>
        ) : (
          <motion.div key="join" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex flex-col gap-3">
            <Card className="flex flex-col gap-3">
              <label className="text-center font-display text-xl">קוד החדר</label>
              <input
                dir="ltr"
                value={code}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={6}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="ABC123"
                className="w-full rounded-2xl border-2 border-white/15 bg-black/40 px-4 py-3 text-center font-display text-4xl tracking-[0.35em] outline-none focus:border-lime"
              />
              {roomInfo && (
                <div className="text-center text-sm text-lime">
                  ✓ נמצא חדר עם {roomInfo.players} שחקנים {roomInfo.stage !== 'lobby' && '· המשחק כבר רץ, תצטרפו מהסיבוב הבא'}
                </div>
              )}
              {code.length === 6 && !roomInfo && <div className="text-center text-sm text-white/50">מחפשים את החדר…</div>}
            </Card>
            <Button big variant="lime" disabled={busy || code.length !== 6 || !connected} onClick={() => go('join')}>
              ⚡ יאללה, נכנסים!
            </Button>
            <button className="py-2 text-white/60 underline" onClick={() => setMode('menu')}>
              חזרה
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <HowToPlay />
    </Screen>
  );
}

function HowToPlay() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="w-full py-2 text-center font-bold text-cyan">
        {open ? 'סגירה' : '❓ איך משחקים?'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="flex flex-col gap-2 pt-2">
              <Card className="text-sm leading-relaxed text-white/80">
                אחד יוצר חדר ושולח לחברים את הקישור או את הקוד. כל אחד נכנס מהטלפון שלו, בוחר כינוי ודמות — ומתחילים! 3 עד 10 שחקנים, הכי כיף עם 5.
              </Card>
              {Object.values(MODES).map((m) => (
                <Card key={m.id} className="flex gap-3">
                  <span className="text-3xl">{m.emoji}</span>
                  <div>
                    <div className="font-display text-lg">{m.name}</div>
                    <div className="text-sm text-white/70">{m.rules.join(' ')}</div>
                  </div>
                </Card>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
