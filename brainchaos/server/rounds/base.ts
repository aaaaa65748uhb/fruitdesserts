import type { ChatMsg, ModeId, ModeView } from '../../shared/types';
import type { QuestionPicker } from '../questions';

export type StatKey =
  | 'fooled'
  | 'foundTruth'
  | 'controlled'
  | 'undetected'
  | 'caughtSomeone'
  | 'votesReceived'
  | 'predictions'
  | 'correctGuesses'
  | 'impostorEscapes';

export interface RoundResult {
  deltas: Record<string, number>;
  highlights: string[];
  stats: [string, StatKey, number][];
}

export interface RoundCtx {
  participants: string[];
  picker: QuestionPicker;
  name(id: string): string;
  isConnected(id: string): boolean;
  /** move to a phase; seconds are at "normal" speed (room applies speed). null = no timer */
  setPhase(phase: string, seconds: number | null): void;
  finish(result: RoundResult): void;
}

export abstract class Round {
  abstract readonly mode: ModeId;
  phase = '';
  chat: ChatMsg[] = [];
  /** players who pressed "continue" on reveal-like phases */
  protected nexted = new Set<string>();

  constructor(protected ctx: RoundCtx) {}

  get participants() {
    return this.ctx.participants;
  }

  isParticipant(id: string) {
    return this.ctx.participants.includes(id);
  }

  protected go(phase: string, seconds: number | null) {
    this.nexted.clear();
    this.ctx.setPhase(phase, seconds);
  }

  abstract start(): void;
  /** Validate & apply a player action. Return an error string (Hebrew) or null. */
  abstract action(playerId: string, type: string, payload: any): string | null;
  /** Current phase is over (timer elapsed or everyone finished) */
  abstract advance(): void;
  /** Participants we are still waiting for in the current phase */
  abstract pending(): string[];
  abstract view(playerId: string): ModeView;

  chatEnabled(): boolean {
    return false;
  }

  /** helper for reveal phases */
  protected handleNext(playerId: string): string | null {
    this.nexted.add(playerId);
    return null;
  }

  protected pendingNext(): string[] {
    return this.participants.filter((p) => !this.nexted.has(p));
  }
}

export function addDelta(d: Record<string, number>, id: string, n: number) {
  d[id] = (d[id] ?? 0) + n;
}
