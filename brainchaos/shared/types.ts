// Shared types between the authoritative server and the React client.

export type ModeId = 'mindControl' | 'whoWrote' | 'wrongQuestion' | 'predict' | 'defend' | 'fakeGenius';
export const ALL_MODES: ModeId[] = ['mindControl', 'whoWrote', 'wrongQuestion', 'predict', 'defend', 'fakeGenius'];

export type TournamentLength = 'quick' | 'normal' | 'marathon';
export type TimerSpeed = 'relaxed' | 'normal' | 'fast';

export interface Avatar {
  color: number;
  shape: number;
  eyes: number;
  mouth: number;
  accessory: number;
}

export interface RoomSettings {
  length: TournamentLength;
  speed: TimerSpeed;
  modes: ModeId[];
  doubleRounds: boolean;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: Avatar;
  score: number;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  /** true while the player waits to join from the next round */
  spectating: boolean;
}

export interface ChatMsg {
  id: number;
  playerId: string;
  text: string;
  ts: number;
}

export type Stage = 'lobby' | 'intro' | 'round' | 'results' | 'final';

// ---------- Mode-specific views (what one player is allowed to see) ----------

export interface MindControlView {
  mode: 'mindControl';
  phase: 'discuss' | 'vote' | 'reveal';
  question: string;
  options: string[];
  isController: boolean;
  /** only sent to the controller */
  secretTarget: number | null;
  myOption: number | null;
  mySuspect: string | null;
  chat: ChatMsg[];
  reveal: null | {
    controllerId: string;
    target: number;
    optionVotes: { playerId: string; option: number | null }[];
    accusations: { playerId: string; suspect: string | null }[];
    caught: boolean;
    controlled: number;
  };
}

export interface WhoWroteView {
  mode: 'whoWrote';
  phase: 'write' | 'guess' | 'stepReveal';
  prompt: string;
  myAnswer: string | null;
  step: number;
  totalSteps: number;
  current: null | { text: string; isMine: boolean };
  /** players who wrote an answer (sorted by seat, never by reveal order) */
  candidates: string[];
  myGuess: string | null;
  stepReveal: null | { authorId: string; guesses: { playerId: string; guess: string | null }[] };
}

export interface WrongQuestionView {
  mode: 'wrongQuestion';
  phase: 'answer' | 'vote' | 'reveal';
  myQuestion: string;
  realQuestion: string | null;
  myAnswer: string | null;
  answers: { playerId: string; text: string }[];
  myVote: string | null;
  chat: ChatMsg[];
  reveal: null | {
    impostorId: string;
    impostorQuestion: string;
    votes: { playerId: string; suspect: string | null }[];
    caught: boolean;
  };
}

export interface PredictView {
  mode: 'predict';
  phase: 'pick' | 'predict' | 'reveal';
  question: string;
  options: string[];
  myPick: number | null;
  targets: string[];
  myPredictions: Record<string, number>;
  reveal: null | {
    picks: Record<string, number | null>;
    predictions: { from: string; to: string; guess: number; correct: boolean }[];
  };
}

export interface DefendView {
  mode: 'defend';
  phase: 'write' | 'vote' | 'reveal';
  myOpinion: string;
  myText: string | null;
  entries: { id: string; opinion: string; text: string; isMine: boolean }[];
  myVote: string | null;
  reveal: null | {
    entries: { id: string; authorId: string; opinion: string; text: string; votes: string[] }[];
  };
}

export interface FakeGeniusView {
  mode: 'fakeGenius';
  phase: 'write' | 'choose' | 'reveal';
  question: string;
  myFake: string | null;
  options: { id: string; text: string; isMine: boolean }[];
  myChoice: string | null;
  reveal: null | {
    truth: string;
    options: { id: string; text: string; isTruth: boolean; authors: string[]; choosers: string[]; house: boolean }[];
  };
}

export type ModeView = MindControlView | WhoWroteView | WrongQuestionView | PredictView | DefendView | FakeGeniusView;

export interface RoundView {
  index: number;
  mode: ModeId;
  double: boolean;
  /** server timestamp (ms) at which the current phase ends; null = no timer */
  endsAt: number | null;
  /** total phase duration in ms, for progress rings */
  duration: number;
  /** ids of connected players the round is still waiting on */
  waitingOn: string[];
  /** did *you* finish the current phase */
  done: boolean;
  /** are you taking part in this round (false = spectator) */
  participating: boolean;
  view: ModeView | null;
}

export interface ResultsView {
  roundIndex: number;
  mode: ModeId;
  double: boolean;
  deltas: Record<string, number>;
  highlights: string[];
}

export interface Award {
  playerId: string;
  title: string;
  emoji: string;
  description: string;
}

export interface FinalView {
  ranking: { playerId: string; score: number; rank: number }[];
  awards: Award[];
}

export interface RoomView {
  code: string;
  you: string;
  hostId: string;
  stage: Stage;
  settings: RoomSettings;
  players: PublicPlayer[];
  serverNow: number;
  roundIndex: number;
  totalRounds: number;
  /** intro stage info */
  intro: null | { mode: ModeId; double: boolean; endsAt: number; duration: number };
  round: RoundView | null;
  results: (ResultsView & { endsAt: number; duration: number }) | null;
  final: FinalView | null;
  /** ids that pressed "continue" during intro/results */
  continued: string[];
}

export interface Ack<T = {}> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface SessionInfo {
  code: string;
  playerId: string;
  token: string;
}

export const LIMITS = {
  nameMax: 14,
  shortAnswer: 60,
  answer: 120,
  argument: 220,
  chat: 120,
  minPlayers: 3,
  maxPlayers: 10,
};

export const AVATAR_RANGES: Record<keyof Avatar, number> = {
  color: 12,
  shape: 6,
  eyes: 8,
  mouth: 8,
  accessory: 10,
};
