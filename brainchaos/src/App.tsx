import { AnimatePresence, motion } from 'framer-motion';
import { useState, type ReactElement } from 'react';
import { Background } from './components/UI';
import { SettingsModal } from './components/SettingsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useClient } from './lib/store';
import { Home } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { Intro } from './screens/Intro';
import { RoundScreen } from './screens/RoundScreen';
import { Results } from './screens/Results';
import { Final } from './screens/Final';

export function App() {
  const room = useClient((s) => s.room);
  const connected = useClient((s) => s.connected);
  const everConnected = useClient((s) => s.everConnected);
  const toasts = useClient((s) => s.toasts);
  const [settings, setSettings] = useState(false);

  let screen: ReactElement;
  if (!room) screen = <Home key="home" />;
  else if (room.stage === 'lobby') screen = <Lobby key="lobby" />;
  else if (room.stage === 'intro') screen = <Intro key={`intro-${room.roundIndex}`} />;
  else if (room.stage === 'round') screen = <RoundScreen key={`round-${room.roundIndex}`} />;
  else if (room.stage === 'results') screen = <Results key={`results-${room.roundIndex}`} />;
  else screen = <Final key="final" />;

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden">
      <Background />

      {/* top-left gear (RTL: left is the "end") */}
      <button
        onClick={() => setSettings(true)}
        aria-label="הגדרות"
        className="glass fixed left-3 top-3 z-40 grid h-11 w-11 place-items-center rounded-2xl text-xl"
        style={{ top: 'max(12px, env(safe-area-inset-top))' }}
      >
        ⚙️
      </button>

      <ErrorBoundary resetKey={`${room?.stage}-${room?.roundIndex}-${room?.round?.view?.phase}`}>
        <AnimatePresence mode="wait">{screen}</AnimatePresence>
      </ErrorBoundary>

      {/* connection banner */}
      <AnimatePresence>
        {everConnected && !connected && (
          <motion.div
            initial={{ y: -80 }}
            animate={{ y: 0 }}
            exit={{ y: -80 }}
            className="fixed inset-x-0 top-0 z-50 flex justify-center p-3"
          >
            <div className="flex items-center gap-2 rounded-2xl bg-[#ff3b5c] px-4 py-2 font-bold shadow-lg">
              <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                ⟳
              </motion.span>
              החיבור נפל — מתחברים מחדש…
            </div>
          </motion.div>
        )}
        {!everConnected && !connected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="fixed inset-x-0 bottom-6 z-50 text-center text-white/60">
            מתחברים לשרת…
          </motion.div>
        )}
      </AnimatePresence>

      {/* toasts */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 30, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              className={`max-w-sm rounded-2xl px-4 py-2.5 text-center font-bold shadow-xl backdrop-blur ${
                t.kind === 'error' ? 'bg-[#ff3b5c]/90' : t.kind === 'success' ? 'bg-lime/90 text-void' : 'bg-plum/95 border border-white/15'
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <SettingsModal open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}
