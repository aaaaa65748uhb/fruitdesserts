import type { WhoWroteView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { DURATIONS } from '../../shared/modes';
import type { WhoQ } from '../questions';
import { cleanText, shuffle } from '../text';
import { Round, addDelta, type RoundResult } from './base';

const D = DURATIONS.whoWrote;

export class WhoWroteRound extends Round {
  readonly mode = 'whoWrote' as const;
  private q!: WhoQ;
  private answers = new Map<string, string>();
  private order: string[] = [];
  private step = 0;
  private guesses: Map<string, string>[] = [];
  private res: RoundResult = { deltas: {}, highlights: [], stats: [] };

  start() {
    this.q = this.ctx.picker.pick('whoWrote', 1)[0];
    this.go('write', D.write);
  }

  private get author() {
    return this.order[this.step];
  }

  action(pid: string, type: string, p: any): string | null {
    if (type === 'next' && this.phase === 'stepReveal') return this.handleNext(pid);
    if (type === 'answer') {
      if (this.phase !== 'write') return 'זמן הכתיבה נגמר';
      if (this.answers.has(pid)) return 'כבר שלחתם תשובה';
      const text = cleanText(p?.text, LIMITS.answer);
      if (text.length < 1) return 'כתבו משהו 🙂';
      this.answers.set(pid, text);
      return null;
    }
    if (type === 'guess') {
      if (this.phase !== 'guess') return 'עוד לא הזמן לנחש';
      if (pid === this.author) return 'זו התשובה שלכם — תעשו פרצוף תמים';
      const g = this.guesses[this.step];
      if (g.has(pid)) return 'כבר ניחשתם';
      const target = String(p?.playerId ?? '');
      if (target === pid) return 'ברור שזה לא אתם 😉';
      if (!this.order.includes(target)) return 'בחרו שחקן שכתב תשובה';
      g.set(pid, target);
      return null;
    }
    return 'פעולה לא חוקית';
  }

  pending(): string[] {
    if (this.phase === 'write') return this.participants.filter((p) => !this.answers.has(p));
    if (this.phase === 'guess') {
      const g = this.guesses[this.step];
      // a guesser needs at least one candidate that isn't themself
      return this.participants.filter((p) => p !== this.author && !g.has(p) && this.order.some((o) => o !== p));
    }
    return this.pendingNext();
  }

  advance() {
    if (this.phase === 'write') {
      this.order = shuffle([...this.answers.keys()]);
      this.guesses = this.order.map(() => new Map());
      if (this.order.length === 0) {
        this.res.highlights.push('אף אחד לא כתב תשובה... שקט מחשיד 🤫');
        return this.ctx.finish(this.res);
      }
      this.step = 0;
      return this.go('guess', D.guess);
    }
    if (this.phase === 'guess') {
      this.scoreStep();
      return this.go('stepReveal', D.stepReveal);
    }
    // stepReveal
    this.step++;
    if (this.step < this.order.length) return this.go('guess', D.guess);
    this.finishRound();
  }

  private scoreStep() {
    const author = this.author;
    for (const [guesser, guess] of this.guesses[this.step]) {
      if (guess === author) {
        addDelta(this.res.deltas, guesser, 100);
        this.res.stats.push([guesser, 'correctGuesses', 1]);
      } else {
        addDelta(this.res.deltas, author, 50);
        this.res.stats.push([author, 'fooled', 1]);
      }
    }
  }

  private finishRound() {
    // best disguise = most wrong guesses
    let best = '';
    let bestN = 0;
    this.order.forEach((a, i) => {
      const wrong = [...this.guesses[i].values()].filter((g) => g !== a).length;
      if (wrong > bestN) {
        best = a;
        bestN = wrong;
      }
    });
    if (best) this.res.highlights.push(`🎭 מאסטר התחפושות: ${this.ctx.name(best)} — ${bestN} ניחושים שגויים`);
    const totalCorrect = this.res.stats.filter((s) => s[1] === 'correctGuesses').length;
    this.res.highlights.push(`🔍 סה״כ ${totalCorrect} ניחושים נכונים בסיבוב`);
    this.ctx.finish(this.res);
  }

  view(pid: string): WhoWroteView {
    const inGuess = this.phase === 'guess' || this.phase === 'stepReveal';
    const author = this.author;
    return {
      mode: 'whoWrote',
      phase: this.phase as WhoWroteView['phase'],
      prompt: this.q.prompt,
      myAnswer: this.answers.get(pid) ?? null,
      step: this.step,
      totalSteps: this.order.length,
      current: inGuess && author ? { text: this.answers.get(author)!, isMine: author === pid } : null,
      candidates: inGuess ? this.participants.filter((p) => this.answers.has(p)) : [],
      myGuess: inGuess ? this.guesses[this.step]?.get(pid) ?? null : null,
      stepReveal:
        this.phase === 'stepReveal'
          ? {
              authorId: author,
              guesses: this.participants
                .filter((p) => p !== author)
                .map((p) => ({ playerId: p, guess: this.guesses[this.step].get(p) ?? null })),
            }
          : null,
    };
  }
}
