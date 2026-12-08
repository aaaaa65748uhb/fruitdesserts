import type { WrongQuestionView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { DURATIONS } from '../../shared/modes';
import { cleanText, randInt } from '../text';
import { Round, addDelta, type RoundResult } from './base';

const D = DURATIONS.wrongQuestion;

export class WrongQuestionRound extends Round {
  readonly mode = 'wrongQuestion' as const;
  private main = '';
  private alt = '';
  private impostor = '';
  private answers = new Map<string, string>();
  private votes = new Map<string, string>();
  private result: WrongQuestionView['reveal'] = null;

  start() {
    const q = this.ctx.picker.pick('wrongQuestion', 1)[0];
    // randomly decide which of the pair is the "real" question for variety
    if (Math.random() < 0.5) {
      this.main = q.a;
      this.alt = q.b;
    } else {
      this.main = q.b;
      this.alt = q.a;
    }
    this.impostor = this.participants[randInt(this.participants.length)];
    this.go('answer', D.answer);
  }

  chatEnabled() {
    return this.phase === 'vote';
  }

  action(pid: string, type: string, p: any): string | null {
    if (type === 'next' && this.phase === 'reveal') return this.handleNext(pid);
    if (type === 'answer') {
      if (this.phase !== 'answer') return 'זמן התשובות נגמר';
      if (this.answers.has(pid)) return 'כבר עניתם';
      const text = cleanText(p?.text, LIMITS.shortAnswer);
      if (!text) return 'כתבו תשובה';
      this.answers.set(pid, text);
      return null;
    }
    if (type === 'vote') {
      if (this.phase !== 'vote') return 'עוד לא הזמן להצביע';
      if (this.votes.has(pid)) return 'כבר הצבעתם';
      const s = String(p?.suspect ?? '');
      if (s === pid) return 'אי אפשר להצביע לעצמכם';
      if (!this.isParticipant(s)) return 'בחרו חשוד';
      this.votes.set(pid, s);
      return null;
    }
    return 'פעולה לא חוקית';
  }

  pending(): string[] {
    if (this.phase === 'answer') return this.participants.filter((p) => !this.answers.has(p));
    if (this.phase === 'vote') return this.participants.filter((p) => !this.votes.has(p));
    return this.pendingNext();
  }

  advance() {
    if (this.phase === 'answer') return this.go('vote', D.vote);
    if (this.phase === 'vote') {
      const counts = new Map<string, number>();
      for (const s of this.votes.values()) counts.set(s, (counts.get(s) ?? 0) + 1);
      const iv = counts.get(this.impostor) ?? 0;
      const caught = iv > 0 && [...counts.entries()].every(([k, n]) => k === this.impostor || n < iv);
      this.result = {
        impostorId: this.impostor,
        impostorQuestion: this.alt,
        votes: this.participants.map((p) => ({ playerId: p, suspect: this.votes.get(p) ?? null })),
        caught,
      };
      return this.go('reveal', D.reveal);
    }
    const r = this.result!;
    const res: RoundResult = { deltas: {}, highlights: [], stats: [] };
    const imp = this.ctx.name(this.impostor);
    let right = 0;
    for (const [voter, s] of this.votes) {
      if (s === this.impostor) {
        right++;
        addDelta(res.deltas, voter, 150);
        res.stats.push([voter, 'caughtSomeone', 1]);
      }
    }
    if (!r.caught) {
      addDelta(res.deltas, this.impostor, 250);
      res.stats.push([this.impostor, 'impostorEscapes', 1]);
      res.highlights.push(`🎭 המתחזה: ${imp} — ובלי להיחשף! השאלה האחרת: "${this.alt}"`);
    } else {
      res.highlights.push(`🎯 תפסתם את המתחזה ${imp}! השאלה האחרת: "${this.alt}"`);
    }
    res.highlights.push(`${right} הצבעות נכונות על המתחזה`);
    this.ctx.finish(res);
  }

  view(pid: string): WrongQuestionView {
    const after = this.phase !== 'answer';
    return {
      mode: 'wrongQuestion',
      phase: this.phase as WrongQuestionView['phase'],
      myQuestion: pid === this.impostor ? this.alt : this.main,
      realQuestion: after ? this.main : null,
      myAnswer: this.answers.get(pid) ?? null,
      answers: after
        ? this.participants.map((p) => ({ playerId: p, text: this.answers.get(p) ?? '' }))
        : [],
      myVote: this.votes.get(pid) ?? null,
      chat: this.chat,
      reveal: this.phase === 'reveal' ? this.result : null,
    };
  }
}
