import type { PredictView } from '../../shared/types';
import { DURATIONS } from '../../shared/modes';
import type { PredictQ } from '../questions';
import { shuffle } from '../text';
import { Round, addDelta, type RoundResult } from './base';

const D = DURATIONS.predict;
const MAX_TARGETS = 4;

export class PredictRound extends Round {
  readonly mode = 'predict' as const;
  private q!: PredictQ;
  private picks = new Map<string, number>();
  private targets = new Map<string, string[]>();
  private predictions = new Map<string, Map<string, number>>();

  start() {
    this.q = this.ctx.picker.pick('predict', 1)[0];
    this.go('pick', D.pick);
  }

  private validOption(o: unknown): o is number {
    return Number.isInteger(o) && (o as number) >= 0 && (o as number) < this.q.options.length;
  }

  action(pid: string, type: string, p: any): string | null {
    if (type === 'next' && this.phase === 'reveal') return this.handleNext(pid);
    if (type === 'pick') {
      if (this.phase !== 'pick') return 'זמן הבחירה נגמר';
      if (this.picks.has(pid)) return 'כבר בחרתם';
      const o = Number(p?.option);
      if (!this.validOption(o)) return 'בחרו תשובה';
      this.picks.set(pid, o);
      return null;
    }
    if (type === 'predict') {
      if (this.phase !== 'predict') return 'עוד לא הזמן לנחש';
      const t = String(p?.target ?? '');
      const o = Number(p?.option);
      if (!(this.targets.get(pid) ?? []).includes(t)) return 'אין לכם ניחוש על השחקן הזה';
      if (!this.validOption(o)) return 'בחרו תשובה';
      const mine = this.predictions.get(pid)!;
      if (mine.has(t)) return 'כבר ניחשתם';
      mine.set(t, o);
      return null;
    }
    return 'פעולה לא חוקית';
  }

  pending(): string[] {
    if (this.phase === 'pick') return this.participants.filter((p) => !this.picks.has(p));
    if (this.phase === 'predict')
      return this.participants.filter((p) => (this.targets.get(p) ?? []).length > (this.predictions.get(p)?.size ?? 0));
    return this.pendingNext();
  }

  advance() {
    if (this.phase === 'pick') {
      const pickers = [...this.picks.keys()];
      for (const p of this.participants) {
        this.targets.set(p, shuffle(pickers.filter((x) => x !== p)).slice(0, MAX_TARGETS));
        this.predictions.set(p, new Map());
      }
      const anyone = [...this.targets.values()].some((t) => t.length > 0);
      return anyone ? this.go('predict', D.predict) : this.go('reveal', D.reveal);
    }
    if (this.phase === 'predict') return this.go('reveal', D.reveal);
    this.finish();
  }

  private allPredictions() {
    const out: { from: string; to: string; guess: number; correct: boolean }[] = [];
    for (const [from, m] of this.predictions) {
      for (const [to, guess] of m) out.push({ from, to, guess, correct: this.picks.get(to) === guess });
    }
    return out;
  }

  private finish() {
    const res: RoundResult = { deltas: {}, highlights: [], stats: [] };
    const preds = this.allPredictions();
    const perPlayer = new Map<string, number>();
    for (const pr of preds) {
      if (pr.correct) {
        addDelta(res.deltas, pr.from, 100);
        perPlayer.set(pr.from, (perPlayer.get(pr.from) ?? 0) + 1);
      }
    }
    for (const [p, n] of perPlayer) res.stats.push([p, 'predictions', n]);
    for (const p of this.participants) {
      const t = this.targets.get(p) ?? [];
      if (t.length >= 2 && (perPlayer.get(p) ?? 0) === t.length) {
        addDelta(res.deltas, p, 100);
        res.highlights.push(`🔮 ${this.ctx.name(p)} — קריאת מחשבות מושלמת! בונוס +100`);
      }
    }
    const correct = preds.filter((p) => p.correct).length;
    res.highlights.unshift(`🔮 ${correct} מתוך ${preds.length} ניחושים היו נכונים`);
    // most popular answer
    const counts = this.q.options.map((_, i) => [...this.picks.values()].filter((x) => x === i).length);
    const max = Math.max(0, ...counts);
    if (max > 0) {
      const top = counts.indexOf(max);
      res.highlights.push(`📊 התשובה הפופולרית: "${this.q.options[top]}" (${max} שחקנים)`);
    }
    // most predictable player
    const predictedRight = new Map<string, number>();
    for (const pr of preds) if (pr.correct) predictedRight.set(pr.to, (predictedRight.get(pr.to) ?? 0) + 1);
    const most = [...predictedRight.entries()].sort((a, b) => b[1] - a[1])[0];
    if (most && most[1] >= 2) res.highlights.push(`📖 הכי צפוי בסיבוב: ${this.ctx.name(most[0])} (${most[1]} ניחשו נכון)`);
    this.ctx.finish(res);
  }

  view(pid: string): PredictView {
    const reveal = this.phase === 'reveal';
    return {
      mode: 'predict',
      phase: this.phase as PredictView['phase'],
      question: this.q.q,
      options: this.q.options,
      myPick: this.picks.get(pid) ?? null,
      targets: this.targets.get(pid) ?? [],
      myPredictions: Object.fromEntries(this.predictions.get(pid) ?? []),
      reveal: reveal
        ? {
            picks: Object.fromEntries(this.participants.map((p) => [p, this.picks.get(p) ?? null])),
            predictions: this.allPredictions(),
          }
        : null,
    };
  }
}
