import type { DefendView } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { DURATIONS } from '../../shared/modes';
import { cleanText, shuffle } from '../text';
import { Round, addDelta, type RoundResult } from './base';

const D = DURATIONS.defend;

interface Entry { id: string; authorId: string; opinion: string; text: string }

export class DefendRound extends Round {
  readonly mode = 'defend' as const;
  private opinions = new Map<string, string>();
  private texts = new Map<string, string>();
  private entries: Entry[] = [];
  private votes = new Map<string, string>();

  start() {
    const qs = this.ctx.picker.pick('defend', this.participants.length);
    this.participants.forEach((p, i) => this.opinions.set(p, qs[i % qs.length].opinion));
    this.go('write', D.write);
  }

  action(pid: string, type: string, p: any): string | null {
    if (type === 'next' && this.phase === 'reveal') return this.handleNext(pid);
    if (type === 'write') {
      if (this.phase !== 'write') return 'זמן הכתיבה נגמר';
      if (this.texts.has(pid)) return 'כבר שלחתם טיעון';
      const text = cleanText(p?.text, LIMITS.argument);
      if (text.length < 2) return 'כתבו טיעון 🙂';
      this.texts.set(pid, text);
      return null;
    }
    if (type === 'vote') {
      if (this.phase !== 'vote') return 'עוד לא הזמן להצביע';
      if (this.votes.has(pid)) return 'כבר הצבעתם';
      const e = this.entries.find((x) => x.id === String(p?.entryId ?? ''));
      if (!e) return 'בחרו טיעון';
      if (e.authorId === pid) return 'אי אפשר להצביע לטיעון של עצמכם 😏';
      this.votes.set(pid, e.id);
      return null;
    }
    return 'פעולה לא חוקית';
  }

  pending(): string[] {
    if (this.phase === 'write') return this.participants.filter((p) => !this.texts.has(p));
    if (this.phase === 'vote')
      return this.participants.filter((p) => !this.votes.has(p) && this.entries.some((e) => e.authorId !== p));
    return this.pendingNext();
  }

  advance() {
    if (this.phase === 'write') {
      this.entries = shuffle([...this.texts.entries()]).map(([authorId, text], i) => ({
        id: `e${i}`,
        authorId,
        text,
        opinion: this.opinions.get(authorId)!,
      }));
      if (this.entries.length < 2) return this.go('reveal', D.reveal);
      return this.go('vote', D.vote);
    }
    if (this.phase === 'vote') return this.go('reveal', D.reveal);
    this.finish();
  }

  private voteCount(id: string) {
    return [...this.votes.values()].filter((v) => v === id).length;
  }

  private finish() {
    const res: RoundResult = { deltas: {}, highlights: [], stats: [] };
    let max = 0;
    for (const e of this.entries) {
      const n = this.voteCount(e.id);
      if (n) {
        addDelta(res.deltas, e.authorId, n * 100);
        res.stats.push([e.authorId, 'votesReceived', n]);
      }
      max = Math.max(max, n);
    }
    if (max > 0) {
      const winners = this.entries.filter((e) => this.voteCount(e.id) === max);
      for (const w of winners) {
        addDelta(res.deltas, w.authorId, 100);
        res.highlights.push(`⚖️ הטיעון המנצח: ${this.ctx.name(w.authorId)} בהגנה על "${w.opinion}" (${max} קולות)`);
      }
      for (const [voter, id] of this.votes) {
        if (winners.some((w) => w.id === id)) addDelta(res.deltas, voter, 25);
      }
    } else {
      res.highlights.push('אף טיעון לא קיבל קולות. בית המשפט נדהם.');
    }
    this.ctx.finish(res);
  }

  view(pid: string): DefendView {
    const reveal = this.phase === 'reveal';
    return {
      mode: 'defend',
      phase: this.phase as DefendView['phase'],
      myOpinion: this.opinions.get(pid) ?? '',
      myText: this.texts.get(pid) ?? null,
      entries:
        this.phase === 'vote' || reveal
          ? this.entries.map((e) => ({ id: e.id, opinion: e.opinion, text: e.text, isMine: e.authorId === pid }))
          : [],
      myVote: this.votes.get(pid) ?? null,
      reveal: reveal
        ? {
            entries: this.entries.map((e) => ({
              ...e,
              votes: [...this.votes.entries()].filter(([, v]) => v === e.id).map(([k]) => k),
            })),
          }
        : null,
    };
  }
}
