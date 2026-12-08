import type { ModeId } from '../shared/types';
import { MIND_CONTROL } from './data/mindControl';
import { WHO_WROTE } from './data/whoWrote';
import { WRONG_QUESTION } from './data/wrongQuestion';
import { PREDICT } from './data/predict';
import { DEFEND } from './data/defend';
import { FAKE_GENIUS } from './data/fakeGenius';
import { shuffle } from './text';

export interface MindQ { id: string; q: string; options: string[] }
export interface WhoQ { id: string; prompt: string }
export interface WrongQ { id: string; a: string; b: string }
export interface PredictQ { id: string; q: string; options: string[] }
export interface DefendQ { id: string; opinion: string }
export interface FakeQ { id: string; q: string; a: string; decoys: string[]; alts: string[] }

export interface QuestionMap {
  mindControl: MindQ;
  whoWrote: WhoQ;
  wrongQuestion: WrongQ;
  predict: PredictQ;
  defend: DefendQ;
  fakeGenius: FakeQ;
}

export const BANK: { [K in ModeId]: QuestionMap[K][] } = {
  mindControl: MIND_CONTROL.map(([q, ...options], i) => ({ id: `mc${i}`, q, options })),
  whoWrote: WHO_WROTE.map((prompt, i) => ({ id: `ww${i}`, prompt })),
  wrongQuestion: WRONG_QUESTION.map(([a, b], i) => ({ id: `wq${i}`, a, b })),
  predict: PREDICT.map(([q, ...options], i) => ({ id: `pr${i}`, q, options })),
  defend: DEFEND.map((opinion, i) => ({ id: `df${i}`, opinion })),
  fakeGenius: FAKE_GENIUS.map(([q, a, d1, d2, alts], i) => ({ id: `fg${i}`, q, a, decoys: [d1, d2], alts: alts ?? [] })),
};

/** Per-room picker that never repeats a question until the whole pool of a mode was used. */
export class QuestionPicker {
  private used = new Set<string>();

  pick<K extends ModeId>(mode: K, n: number): QuestionMap[K][] {
    const pool = BANK[mode] as QuestionMap[K][];
    let fresh = pool.filter((q) => !this.used.has(q.id));
    if (fresh.length < n) {
      // pool exhausted: forget this mode's history and start over
      for (const q of pool) this.used.delete(q.id);
      fresh = pool.slice();
    }
    const chosen = shuffle(fresh).slice(0, n);
    for (const q of chosen) this.used.add(q.id);
    return chosen;
  }

  usedCount(): number {
    return this.used.size;
  }
}
