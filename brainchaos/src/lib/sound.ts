// Original synthesized sound effects (Web Audio) + haptics. No audio files needed.

const PREF_KEY = 'bc-prefs';
export interface Prefs {
  sound: boolean;
  vibration: boolean;
  volume: number;
}
export const prefs: Prefs = { sound: true, vibration: true, volume: 0.7, ...safeParse(localStorage.getItem(PREF_KEY)) };
function safeParse(s: string | null) {
  try {
    return s ? JSON.parse(s) : {};
  } catch {
    return {};
  }
}
export function savePrefs(p: Partial<Prefs>) {
  Object.assign(prefs, p);
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
function ac(): AudioContext | null {
  if (!prefs.sound) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    master!.gain.value = prefs.volume * 0.5;
    return ctx;
  } catch {
    return null;
  }
}
// browsers only allow audio after a gesture
if (typeof window !== 'undefined') {
  const unlock = () => {
    ac();
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
}

type Wave = OscillatorType;
function tone(freq: number, dur: number, opts: { type?: Wave; at?: number; gain?: number; slideTo?: number; attack?: number } = {}) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
  const peak = opts.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(dur: number, opts: { at?: number; gain?: number; freq?: number } = {}) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (opts.at ?? 0);
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(opts.freq ?? 1800, t);
  f.frequency.exponentialRampToValueAtTime(300, t + dur);
  const g = c.createGain();
  g.gain.value = opts.gain ?? 0.25;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export function vibrate(pattern: number | number[]) {
  if (!prefs.vibration) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}

export const sfx = {
  tap() {
    tone(660, 0.06, { type: 'triangle', gain: 0.15 });
    vibrate(8);
  },
  select() {
    tone(520, 0.07, { type: 'square', gain: 0.08 });
    tone(780, 0.09, { type: 'triangle', gain: 0.12, at: 0.05 });
    vibrate(12);
  },
  submit() {
    tone(440, 0.09, { type: 'triangle', gain: 0.2 });
    tone(660, 0.09, { type: 'triangle', gain: 0.2, at: 0.08 });
    tone(990, 0.16, { type: 'triangle', gain: 0.22, at: 0.16 });
    vibrate([15, 40, 25]);
  },
  join() {
    tone(392, 0.12, { type: 'sine', gain: 0.2 });
    tone(587, 0.18, { type: 'sine', gain: 0.2, at: 0.1 });
  },
  whoosh() {
    noise(0.35, { gain: 0.18, freq: 2600 });
    tone(220, 0.3, { type: 'sawtooth', gain: 0.04, slideTo: 880 });
  },
  tick() {
    tone(1200, 0.04, { type: 'square', gain: 0.06 });
  },
  tickUrgent() {
    tone(1500, 0.07, { type: 'square', gain: 0.12 });
    vibrate(20);
  },
  countdown() {
    tone(880, 0.15, { type: 'square', gain: 0.12 });
    vibrate(30);
  },
  go() {
    tone(1320, 0.35, { type: 'square', gain: 0.14 });
    tone(660, 0.35, { type: 'sawtooth', gain: 0.06 });
    vibrate([40, 30, 60]);
  },
  reveal() {
    tone(300, 0.5, { type: 'sawtooth', gain: 0.05, slideTo: 1200 });
    tone(1200, 0.12, { type: 'triangle', gain: 0.2, at: 0.45 });
    noise(0.2, { at: 0.42, gain: 0.12, freq: 4000 });
  },
  point() {
    tone(988, 0.08, { type: 'square', gain: 0.08 });
    tone(1319, 0.14, { type: 'square', gain: 0.08, at: 0.07 });
  },
  wrong() {
    tone(220, 0.25, { type: 'sawtooth', gain: 0.12, slideTo: 110 });
    vibrate([60, 40, 60]);
  },
  error() {
    tone(180, 0.12, { type: 'square', gain: 0.1 });
    tone(150, 0.16, { type: 'square', gain: 0.1, at: 0.1 });
    vibrate(80);
  },
  double() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, { type: 'square', gain: 0.09, at: i * 0.07 }));
    vibrate([30, 30, 30, 30, 80]);
  },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.7 : 0.16, { type: 'square', gain: 0.1, at: i * 0.13 }));
    notes.forEach((f, i) => tone(f / 2, 0.16, { type: 'triangle', gain: 0.12, at: i * 0.13 }));
    vibrate([50, 50, 50, 50, 200]);
  },
  chat() {
    tone(1046, 0.05, { type: 'sine', gain: 0.08 });
  },
};
