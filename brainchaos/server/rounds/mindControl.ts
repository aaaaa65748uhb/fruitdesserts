import type { MindControlView } from '../../shared/types';
import { DURATIONS } from '../../shared/modes';
import type { MindQ } from '../questions';
import { randInt } from '../text';
import { Round, addDelta, type RoundResult } from './base';

const D = DURATIONS.mindControl;

export class MindControlRound extends Round {
  readonly mode = 'mindControl' as const;
  private q!: MindQ;
  private controller = '';
  private target = 0;
  private readyToVote = new Set<string>();
  private votes = new Map<string, { option: number; suspect: string }>();
  private result: MindControlView['reveal'] = null;

  start() {
    this.q = this.ctx.picker.pick('mindControl', 1)[0];
    this.controller = this.participants[randInt(this.participants.length)];
    this.target = randInt(this.q.options.length);
    this.go('discuss', D.discuss);
  }

  chatEnabled() {
    return this.phase === 'discuss' || this.phase === 'vote';
  }

  action(pid: string, type: string, p: any): string | null {
    if (type === 'next' && this.phase === 'reveal') return this.handleNext(pid);
    if (type === 'readyToVote' && this.phase === 'discuss') {
      this.readyToVote.add(pid);
      return null;
    }
    if (type === 'vote') {
      if (this.phase !== 'vote' && this.phase !== 'discuss') return 'עוד לא הזמן להצביע';
      if (this.votes.has(pid)) return 'כבר הצבעתם';
      const option = Number(p?.option);
      const suspect = String(p?.suspect ?? '');
      if (!Number.isInteger(option) || option < 0 || option >= this.q.options.length) return 'בחרו תשובה';
      if (suspect === pid) return 'אי אפשר לחשוד בעצמכם 😅';
      if (!this.isParticipant(suspect)) return 'בחרו חשוד';
      this.votes.set(pid, { option, suspect });
      this.readyToVote.add(pid);
      return null;
    }
    return 'פעולה לא חוקית';
  }

  pending(): string[] {
    if (this.phase === 'discuss') return this.participants.filter((p) => !this.readyToVote.has(p));
    if (this.phase === 'vote') return this.participants.filter((p) => !this.votes.has(p));
    return this.pendingNext();
  }

  advance() {
    if (this.phase === 'discuss') return this.go('vote', D.vote);
    if (this.phase === 'vote') {
      this.computeReveal();
      return this.go('reveal', D.reveal);
    }
    this.finish();
  }

  private computeReveal() {
    const others = this.participants.filter((p) => p !== this.controller);
    const controlled = others.filter((p) => this.votes.get(p)?.option === this.target).length;
    const accusers = others.filter((p) => this.votes.get(p)?.suspect === this.controller).length;
    const caught = others.length > 0 && accusers * 2 >= others.length;
    this.result = {
      controllerId: this.controller,
      target: this.target,
      optionVotes: this.participants.map((p) => ({ playerId: p, option: this.votes.get(p)?.option ?? null })),
      accusations: this.participants.map((p) => ({ playerId: p, suspect: this.votes.get(p)?.suspect ?? null })),
      caught,
      controlled,
    };
  }

  private finish() {
    const r = this.result!;
    const res: RoundResult = { deltas: {}, highlights: [], stats: [] };
    const c = this.controller;
    const cn = this.ctx.name(c);
    addDelta(res.deltas, c, r.controlled * 100 + (r.caught ? 0 : 200));
    if (r.controlled) res.stats.push([c, 'controlled', r.controlled]);
    if (!r.caught) res.stats.push([c, 'undetected', 1]);
    for (const a of r.accusations) {
      if (a.playerId !== c && a.suspect === c) {
        addDelta(res.deltas, a.playerId, 150);
        res.stats.push([a.playerId, 'caughtSomeone', 1]);
      }
    }
    res.highlights.push(`🧠 השולט במוח היה: ${cn}`);
    if (r.controlled > 0) res.highlights.push(`${r.controlled} שחקנים נפלו בשליטה של ${cn} ובחרו ב"${this.q.options[this.target]}"`);
    else res.highlights.push(`אף אחד לא נכנע לשליטה של ${cn}. מוחות מברזל!`);
    res.highlights.push(r.caught ? `🚨 הקבוצה חשפה את ${cn}!` : `🥷 כמעט אף אחד לא חשד ב${cn}`);
    this.ctx.finish(res);
  }

  view(pid: string): MindControlView {
    const v = this.votes.get(pid);
    const isController = pid === this.controller;
    return {
      mode: 'mindControl',
      phase: this.phase as MindControlView['phase'],
      question: this.q.q,
      options: this.q.options,
      isController,
      secretTarget: isController || this.phase === 'reveal' ? this.target : null,
      myOption: v?.option ?? null,
      mySuspect: v?.suspect ?? null,
      chat: this.chat,
      reveal: this.phase === 'reveal' ? this.result : null,
    };
  }
}
