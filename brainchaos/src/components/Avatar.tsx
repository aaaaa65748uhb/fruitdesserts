import { memo, useId } from 'react';
import type { Avatar as AvatarT } from '../../shared/types';

export const AVATAR_COLORS: [string, string][] = [
  ['#c45bff', '#7a1fff'],
  ['#3ff0ff', '#0096c7'],
  ['#c8ff3d', '#4fbf00'],
  ['#ff6be6', '#d1008f'],
  ['#ffa24a', '#ff4d1a'],
  ['#ffe15a', '#ffaa00'],
  ['#ff5c7a', '#d4002f'],
  ['#6b8cff', '#2a3fd6'],
  ['#2ee6b6', '#00997a'],
  ['#9effd5', '#3cc99a'],
  ['#d7c2ff', '#9a7bff'],
  ['#f4f0ff', '#b9b0d6'],
];

function Body({ shape, fill }: { shape: number; fill: string }) {
  switch (shape) {
    case 1:
      return <rect x="17" y="22" width="66" height="68" rx="24" fill={fill} />;
    case 2:
      return (
        <path
          d="M18 58c0-20 14-36 32-36s32 16 32 36v28c-5 0-6-6-11-6s-6 6-10.5 6S54 80 50 80s-6 6-10.5 6S35 80 29 80s-6 6-11 6z"
          fill={fill}
        />
      );
    case 3:
      return <ellipse cx="50" cy="56" rx="31" ry="36" fill={fill} />;
    case 4:
      return (
        <g fill={fill}>
          <path d="M22 40 L24 12 L44 28 Z" />
          <path d="M78 40 L76 12 L56 28 Z" />
          <circle cx="50" cy="57" r="33" />
        </g>
      );
    case 5:
      return (
        <path
          d="M50 18l7 9 11-4 2 11 11 3-4 11 8 8-9 7 2 11-11 2-3 11-11-4-9 8-8-8-11 4-3-11-11-2 2-11-9-7 8-8-4-11 11-3 2-11 11 4z"
          fill={fill}
          strokeLinejoin="round"
        />
      );
    default:
      return <circle cx="50" cy="56" r="34" fill={fill} />;
  }
}

function Eyes({ v }: { v: number }) {
  const W = '#fff';
  const K = '#120822';
  switch (v) {
    case 1:
      return (
        <g>
          <ellipse cx="38" cy="50" rx="9" ry="10" fill={W} />
          <ellipse cx="62" cy="50" rx="9" ry="10" fill={W} />
          <circle cx="35" cy="52" r="4.5" fill={K} />
          <circle cx="59" cy="52" r="4.5" fill={K} />
          <circle cx="33.5" cy="50" r="1.5" fill={W} />
          <circle cx="57.5" cy="50" r="1.5" fill={W} />
        </g>
      );
    case 2:
      return (
        <g stroke={K} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M31 52q7-9 14 0" />
          <path d="M55 52q7-9 14 0" />
        </g>
      );
    case 3:
      return (
        <g>
          <circle cx="38" cy="52" r="6" fill={W} />
          <circle cx="62" cy="52" r="6" fill={W} />
          <circle cx="39" cy="53" r="3" fill={K} />
          <circle cx="61" cy="53" r="3" fill={K} />
          <path d="M29 41l15 6M71 41l-15 6" stroke={K} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 4:
      return (
        <g>
          <circle cx="50" cy="48" r="13" fill={W} />
          <circle cx="50" cy="50" r="6.5" fill={K} />
          <circle cx="47.5" cy="47" r="2.2" fill={W} />
        </g>
      );
    case 5:
      return (
        <g fill="#ffe15a" stroke={K} strokeWidth="1.5">
          <path d="M38 41l2.6 6 6.4.5-5 4.2 1.6 6.3-5.6-3.4-5.6 3.4 1.6-6.3-5-4.2 6.4-.5z" />
          <path d="M62 41l2.6 6 6.4.5-5 4.2 1.6 6.3-5.6-3.4-5.6 3.4 1.6-6.3-5-4.2 6.4-.5z" />
        </g>
      );
    case 6:
      return (
        <g>
          <circle cx="38" cy="51" r="7" fill={W} />
          <circle cx="62" cy="51" r="7" fill={W} />
          <circle cx="38" cy="53" r="3.5" fill={K} />
          <circle cx="62" cy="53" r="3.5" fill={K} />
          <path d="M30 50a8 8 0 0 1 16 0z" fill="rgba(0,0,0,.35)" />
          <path d="M54 50a8 8 0 0 1 16 0z" fill="rgba(0,0,0,.35)" />
          <path d="M30 50h16M54 50h16" stroke={K} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 7:
      return (
        <g fill="#ff2b6b" stroke={K} strokeWidth="1.2">
          <path d="M38 58c-9-6-11-10-8-13 2.5-2.5 6-1 8 1.5 2-2.5 5.5-4 8-1.5 3 3 1 7-8 13z" />
          <path d="M62 58c-9-6-11-10-8-13 2.5-2.5 6-1 8 1.5 2-2.5 5.5-4 8-1.5 3 3 1 7-8 13z" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx="38" cy="51" r="6.5" fill={W} />
          <circle cx="62" cy="51" r="6.5" fill={W} />
          <circle cx="39" cy="52" r="3.4" fill={K} />
          <circle cx="63" cy="52" r="3.4" fill={K} />
        </g>
      );
  }
}

function Mouth({ v }: { v: number }) {
  const K = '#120822';
  switch (v) {
    case 1:
      return <path d="M36 64h28a14 14 0 0 1-28 0z" fill={K} stroke={K} strokeWidth="2" strokeLinejoin="round" />;
    case 2:
      return (
        <g>
          <path d="M38 65q12 10 24 0" stroke={K} strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M52 67q1 9 6 8t2-10z" fill="#ff5c8a" stroke={K} strokeWidth="1.5" />
        </g>
      );
    case 3:
      return <ellipse cx="50" cy="69" rx="6" ry="7.5" fill={K} />;
    case 4:
      return <path d="M40 69q10 4 20-5" stroke={K} strokeWidth="4" strokeLinecap="round" fill="none" />;
    case 5:
      return (
        <g>
          <rect x="35" y="63" width="30" height="12" rx="5" fill="#fff" stroke={K} strokeWidth="3" />
          <path d="M45 63v12M55 63v12M35 69h30" stroke={K} strokeWidth="1.8" />
        </g>
      );
    case 6:
      return <path d="M36 69q3.5-5 7 0t7 0 7 0 7 0" stroke={K} strokeWidth="3.5" strokeLinecap="round" fill="none" />;
    case 7:
      return (
        <g>
          <path d="M36 64q14 12 28 0z" fill={K} stroke={K} strokeWidth="2" strokeLinejoin="round" />
          <path d="M40 65l2.5 6 2.5-5.5zM55 65.5l2.5 5.5 2.5-6z" fill="#fff" />
        </g>
      );
    default:
      return <path d="M38 65q12 11 24 0" stroke={K} strokeWidth="4" strokeLinecap="round" fill="none" />;
  }
}

function Accessory({ v }: { v: number }) {
  const K = '#120822';
  switch (v) {
    case 1:
      return (
        <path d="M32 26l5-16 8 10 5-13 5 13 8-10 5 16z" fill="#ffd23f" stroke="#a86b00" strokeWidth="2" strokeLinejoin="round" />
      );
    case 2:
      return (
        <g>
          <path d="M24 34q26-26 52 0z" fill="#00e5ff" stroke={K} strokeWidth="2" />
          <path d="M72 33q14 1 16 6-8 2-18-1z" fill="#00b0c7" stroke={K} strokeWidth="2" />
          <circle cx="50" cy="18" r="3" fill={K} />
        </g>
      );
    case 3:
      return (
        <g>
          <path d="M20 54q0-38 30-38t30 38" stroke={K} strokeWidth="5" fill="none" />
          <rect x="12" y="46" width="12" height="20" rx="5" fill="#ff2bd6" stroke={K} strokeWidth="2" />
          <rect x="76" y="46" width="12" height="20" rx="5" fill="#ff2bd6" stroke={K} strokeWidth="2" />
        </g>
      );
    case 4:
      return (
        <g fill="#ff3b3b" stroke={K} strokeWidth="2" strokeLinejoin="round">
          <path d="M30 32q-8-14 0-24 2 12 12 18z" />
          <path d="M70 32q8-14 0-24-2 12-12 18z" />
        </g>
      );
    case 5:
      return <ellipse cx="50" cy="12" rx="20" ry="5" fill="none" stroke="#fff6a8" strokeWidth="4" />;
    case 6:
      return (
        <g stroke={K} strokeWidth="2" strokeLinejoin="round">
          <path d="M50 24l-16-9v18z" fill="#ff5ca8" />
          <path d="M50 24l16-9v18z" fill="#ff5ca8" />
          <circle cx="50" cy="24" r="4.5" fill="#ff86c2" />
        </g>
      );
    case 7:
      return (
        <g>
          <path d="M42 24q-4-10-10-14M58 24q4-10 10-14" stroke={K} strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="31" cy="9" r="5" fill="#a3ff12" stroke={K} strokeWidth="2" />
          <circle cx="69" cy="9" r="5" fill="#a3ff12" stroke={K} strokeWidth="2" />
        </g>
      );
    case 8:
      return (
        <g>
          <path d="M38 26l12-24 12 24z" fill="#b026ff" stroke={K} strokeWidth="2" strokeLinejoin="round" />
          <path d="M42 18l16 0M45 11l10 0" stroke="#a3ff12" strokeWidth="2.5" />
          <circle cx="50" cy="3" r="3.5" fill="#ffe15a" stroke={K} strokeWidth="1.5" />
        </g>
      );
    case 9:
      return (
        <g>
          <path d="M26 46h48" stroke={K} strokeWidth="3" />
          <rect x="27" y="44" width="20" height="13" rx="5" fill={K} />
          <rect x="53" y="44" width="20" height="13" rx="5" fill={K} />
          <path d="M31 47l6 0M57 47l6 0" stroke="#00e5ff" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

interface Props {
  avatar: AvatarT;
  size?: number;
  className?: string;
  dim?: boolean;
}

function AvatarImpl({ avatar, size = 56, className = '', dim }: Props) {
  const uid = useId().replace(/:/g, '');
  const [c1, c2] = AVATAR_COLORS[avatar.color % AVATAR_COLORS.length];
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ filter: dim ? 'grayscale(.9) brightness(.6)' : undefined, overflow: 'visible' }}
      aria-hidden
    >
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
        <radialGradient id={`h${uid}`} cx="0.35" cy="0.25" r="0.6">
          <stop offset="0" stopColor="#fff" stopOpacity=".45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="94" rx="24" ry="4" fill="rgba(0,0,0,.35)" />
      <g stroke="#120822" strokeWidth="0">
        <Body shape={avatar.shape} fill={`url(#g${uid})`} />
        <Body shape={avatar.shape} fill={`url(#h${uid})`} />
      </g>
      <circle cx="30" cy="63" r="5" fill="#ff4d8d" opacity=".35" />
      <circle cx="70" cy="63" r="5" fill="#ff4d8d" opacity=".35" />
      <Eyes v={avatar.eyes} />
      <Mouth v={avatar.mouth} />
      <Accessory v={avatar.accessory} />
    </svg>
  );
}

export const Avatar = memo(AvatarImpl);

export function randomAvatar(): AvatarT {
  const r = (n: number) => Math.floor(Math.random() * n);
  return { color: r(12), shape: r(6), eyes: r(8), mouth: r(8), accessory: r(10) };
}
