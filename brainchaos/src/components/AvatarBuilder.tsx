import { motion } from 'framer-motion';
import { useState } from 'react';
import type { Avatar as AvatarT } from '../../shared/types';
import { AVATAR_RANGES } from '../../shared/types';
import { Avatar, AVATAR_COLORS, randomAvatar } from './Avatar';
import { sfx } from '../lib/sound';

const TABS: { key: keyof AvatarT; label: string }[] = [
  { key: 'color', label: 'צבע' },
  { key: 'shape', label: 'גוף' },
  { key: 'eyes', label: 'עיניים' },
  { key: 'mouth', label: 'פה' },
  { key: 'accessory', label: 'אקססוריז' },
];

export function AvatarBuilder({ value, onChange }: { value: AvatarT; onChange: (a: AvatarT) => void }) {
  const [tab, setTab] = useState<keyof AvatarT>('color');
  const n = AVATAR_RANGES[tab];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              sfx.tap();
              setTab(t.key);
            }}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-bold transition ${tab === t.key ? 'bg-electric text-white shadow-neon' : 'bg-white/10 text-white/70'}`}
          >
            {t.label}
          </button>
        ))}
        <button
          onClick={() => {
            sfx.select();
            onChange(randomAvatar());
          }}
          className="ms-auto shrink-0 rounded-xl bg-lime/20 px-3 py-1.5 text-sm font-bold text-lime"
        >
          🎲 הפתעה
        </button>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {Array.from({ length: n }, (_, i) => {
          const preview = { ...value, [tab]: i };
          const sel = value[tab] === i;
          return (
            <motion.button
              key={i}
              whileTap={{ scale: 0.85 }}
              onClick={() => {
                sfx.select();
                onChange(preview);
              }}
              className={`grid aspect-square place-items-center rounded-xl border-2 transition ${sel ? 'border-cyan bg-cyan/15' : 'border-transparent bg-white/[.05]'}`}
            >
              {tab === 'color' ? (
                <span
                  className="h-7 w-7 rounded-full"
                  style={{ background: `linear-gradient(135deg, ${AVATAR_COLORS[i][0]}, ${AVATAR_COLORS[i][1]})` }}
                />
              ) : (
                <Avatar avatar={preview} size={40} />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
