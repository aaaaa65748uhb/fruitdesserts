import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { act, leaveRoom, useClient } from '../lib/store';
import { prefs, savePrefs, sfx, vibrate } from '../lib/sound';
import { Button } from './UI';

function Toggle({ on, onChange, label, emoji }: { on: boolean; onChange: (v: boolean) => void; label: string; emoji: string }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between rounded-2xl bg-white/[.06] px-4 py-3 text-lg font-bold"
    >
      <span>
        {emoji} {label}
      </span>
      <span className={`relative h-8 w-14 rounded-full transition-colors ${on ? 'bg-lime' : 'bg-white/20'}`}>
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 30 }}
          className="absolute top-1 h-6 w-6 rounded-full bg-white shadow"
          style={{ right: on ? 4 : undefined, left: on ? undefined : 4 }}
        />
      </span>
    </button>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [, force] = useState(0);
  const room = useClient((s) => s.room);
  const isHost = room && room.hostId === room.you;
  const inGame = room && room.stage !== 'lobby' && room.stage !== 'final';
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 300 }}
            animate={{ y: 0 }}
            exit={{ y: 300 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="glass safe-bottom w-full max-w-md rounded-t-[2rem] bg-night/95 p-5 sm:rounded-[2rem]"
          >
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/25" />
            <h2 className="mb-4 font-display text-3xl">הגדרות</h2>
            <div className="flex flex-col gap-3">
              <Toggle
                emoji="🔊"
                label="צלילים"
                on={prefs.sound}
                onChange={(v) => {
                  savePrefs({ sound: v });
                  force((x) => x + 1);
                  if (v) sfx.select();
                }}
              />
              {prefs.sound && (
                <label className="flex items-center gap-3 rounded-2xl bg-white/[.06] px-4 py-3">
                  <span className="font-bold">עוצמה</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.1}
                    value={prefs.volume}
                    onChange={(e) => {
                      savePrefs({ volume: Number(e.target.value) });
                      force((x) => x + 1);
                    }}
                    onPointerUp={() => sfx.point()}
                    className="flex-1 accent-[#b026ff]"
                  />
                </label>
              )}
              <Toggle
                emoji="📳"
                label="רטט"
                on={prefs.vibration}
                onChange={(v) => {
                  savePrefs({ vibration: v });
                  force((x) => x + 1);
                  if (v) vibrate([30, 30, 30]);
                }}
              />
              {room && (
                <>
                  {isHost && inGame && (
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        if (confirm('לסיים את הטורניר עכשיו ולעבור לטקס הניצחון?')) {
                          await act('game:end');
                          onClose();
                        }
                      }}
                    >
                      🏁 סיום הטורניר עכשיו
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    onClick={async () => {
                      if (confirm('לצאת מהחדר?')) {
                        await leaveRoom();
                        onClose();
                      }
                    }}
                  >
                    🚪 יציאה מהחדר
                  </Button>
                </>
              )}
              <Button variant="cyan" onClick={onClose}>
                סגירה
              </Button>
              <p className="text-center text-xs text-white/40">BrainChaos · משחק מסיבה לחברים · בלי הרשמה</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
