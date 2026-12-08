import type { FakeGeniusView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { DURATIONS } from '../../shared/modes';
import type { FakeQ } from '../questions';
import { cleanText, normalize, sameAnswer, shuffle } from '../text';
import { Round, addDelta, type RoundResult } from './base';

const D = DURATIONS.fakeGenius;

interface Opt { id: string; text: string; isTruth: boolean; authors: string[]; house: boolean }

export class FakeGeniusRound extends Round {
  readonly mode = 'fakeGenius' as const;
  private q!: FakeQ;
  private fakes = new Map<string, string>();
  private options: Opt[] = [];
  private choices = new Map<string, string>();

  start() {
    this.q = this.ctx.picker.pick('fakeGenius', 1)[0];
    this.go('write', D.write);
  }

  private isTruth(text: string) {
    return [this.q.a, ...this.q.alts].some((t) => sameAnswer(t, text));
  }

  action(pid: string, type: string, p: any): string | null {
    if (type === 'next' && this.phase === 'reveal') return this.handleNext(pid);
    if (type === 'fake') {
      if (this.phase !== 'write') return 'זמן הכתיבה נגמר';
      if (this.fakes.has(pid)) return 'כבר שלחתם תשובה';
      const text = cleanText(p?.text, LIMITS.shortAnswer);
      if (!normalize(text)) return 'כתבו תשובה מזויפת';
      if (this.isTruth(text)) return 'וואו, זאת בדיוק התשובה האמיתית! 😱 תמציאו שקר אחר';
      this.fakes.set(pid, text);
      return null;
    }
    if (type === 'choose') {
      if (this.phase !== 'choose') return 'עוד לא הזמן לבחור';
      if (this.choices.has(pid)) return 'כבר בחרתם';
      const o = this.options.find((x) => x.id === String(p?.optionId ?? ''));
      if (!o) return 'בחרו תשובה';
      if (o.authors.includes(pid)) return 'זה השקר שלכם, חכמים 😄';
      this.choices.set(pid, o.id);
      return null;
    }
    return 'פעולה לא חוקית';
  }

  pending(): string[] {
    if (this.phase === 'write') return this.participants.filter((p) => !this.fakes.has(p));
    if (this.phase === 'choose') return this.participants.filter((p) => !this.choices.has(p));
    return this.pendingNext();
  }

  private buildOptions() {
    const opts: Opt[] = [];
    for (const [pid, text] of this.fakes) {
      const same = opts.find((o) => sameAnswer(o.text, text));
      if (same) same.authors.push(pid);
      else opts.push({ id: '', text, isTruth: false, authors: [pid], house: false });
    }
    opts.push({ id: '', text: this.q.a, isTruth: true, authors: [], house: false });
    for (const d of this.q.decoys) {
      if (opts.length >= 4) break;
      if (!opts.some((o) => sameAnswer(o.text, d))) opts.push({ id: '', text: d, isTruth: false, authors: [], house: true });
    }
    this.options = shuffle(opts).map((o, i) => ({ ...o, id: `o${i}` }));
  }

  advance() {
    if (this.phase === 'write') {
      this.buildOptions();
      return this.go('choose', D.choose);
    }
    if (this.phase === 'choose') return this.go('reveal', D.reveal);
    this.finish();
  }

  private choosers(id: string) {
    return [...this.choices.entries()].filter(([, c]) => c === id).map(([p]) => p);
  }

  private finish() {
    const res: RoundResult = { deltas: {}, highlights: [], stats: [] };
    const truth = this.options.find((o) => o.isTruth)!;
    const found = this.choosers(truth.id);
    for (const p of found) {
      addDelta(res.deltas, p, 200);
      res.stats.push([p, 'foundTruth', 1]);
    }
    let bestLie: Opt | null = null;
    for (const o of this.options) {
      if (o.isTruth || o.house) continue;
      const fooled = this.choosers(o.id).length;
      for (const a of o.authors) {
        if (fooled) {
          addDelta(res.deltas, a, fooled * 100);
          res.stats.push([a, 'fooled', fooled]);
        }
      }
      if (fooled && (!bestLie || fooled > this.choosers(bestLie.id).length)) bestLie = o;
    }
    res.highlights.push(`✅ התשובה האמיתית: "${this.q.a}"`);
    if (bestLie)
      res.highlights.push(
        `🤥 השקר הכי משכנע: "${bestLie.text}" של ${bestLie.authors.map((a) => this.ctx.name(a)).join(' ו')} (${this.choosers(bestLie.id).length} נפלו)`,
      );
    res.highlights.push(found.length ? `🧠 ${found.length} גאונים אמיתיים מצאו את האמת` : '🙈 אף אחד לא מצא את האמת!');
    this.ctx.finish(res);
  }

  view(pid: string): FakeGeniusView {
    const reveal = this.phase === 'reveal';
    return {
      mode: 'fakeGenius',
      phase: this.phase as FakeGeniusView['phase'],
      question: this.q.q,
      myFake: this.fakes.get(pid) ?? null,
      options: this.phase === 'write' ? [] : this.options.map((o) => ({ id: o.id, text: o.text, isMine: o.authors.includes(pid) })),
      myChoice: this.choices.get(pid) ?? null,
      reveal: reveal
        ? {
            truth: this.q.a,
            options: this.options.map((o) => ({ ...o, choosers: this.choosers(o.id) })),
          }
        : null,
    };
  }
}
