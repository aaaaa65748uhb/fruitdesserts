import { randomBytes } from 'node:crypto';
import type { Server } from 'socket.io';
import {
  ALL_MODES,
  AVATAR_RANGES,
  LIMITS,
  type Avatar,
  type Award,
  type ModeId,
  type PublicPlayer,
  type RoomSettings,
  type RoomView,
  type Stage,
} from '../shared/types';
import { DURATIONS, LENGTHS, MODES, SPEEDS } from '../shared/modes';
import { QuestionPicker } from './questions';
import { cleanText, shuffle } from './text';
import type { Round, RoundCtx, RoundResult, StatKey } from './rounds/base';
import { MindControlRound } from './rounds/mindControl';
import { WhoWroteRound } from './rounds/whoWrote';
import { WrongQuestionRound } from './rounds/wrongQuestion';
import { PredictRound } from './rounds/predict';
import { DefendRound } from './rounds/defend';
import { FakeGeniusRound } from './rounds/fakeGenius';

export const TIME_SCALE = Number(process.env.TIME_SCALE ?? '1') || 1;
const HOST_GRACE_MS = 20_000;
const ADVANCE_DELAY_MS = Math.max(50, Math.round(900 * Math.min(1, TIME_SCALE)));

export interface Player {
  id: string;
  token: string;
  name: string;
  avatar: Avatar;
  score: number;
  socketId: string | null;
  connected: boolean;
  ready: boolean;
  left: boolean;
  lastSeen: number;
  stats: Partial<Record<StatKey, number>>;
}

const ROUND_CLASSES: Record<ModeId, new (ctx: RoundCtx) => Round> = {
  mindControl: MindControlRound,
  whoWrote: WhoWroteRound,
  wrongQuestion: WrongQuestionRound,
  predict: PredictRound,
  defend: DefendRound,
  fakeGenius: FakeGeniusRound,
};

export function sanitizeAvatar(a: any): Avatar {
  const out = {} as Avatar;
  for (const k of Object.keys(AVATAR_RANGES) as (keyof Avatar)[]) {
    const v = Number(a?.[k]);
    out[k] = Number.isInteger(v) && v >= 0 && v < AVATAR_RANGES[k] ? v : 0;
  }
  return out;
}

export function sanitizeName(n: unknown): string {
  return cleanText(n, LIMITS.nameMax);
}

export function sanitizeSettings(s: any, prev: RoomSettings): RoomSettings {
  const length = s?.length in LENGTHS ? s.length : prev.length;
  const speed = s?.speed in SPEEDS ? s.speed : prev.speed;
  let modes: ModeId[] = Array.isArray(s?.modes) ? ALL_MODES.filter((m) => s.modes.includes(m)) : prev.modes;
  if (modes.length === 0) modes = prev.modes;
  const doubleRounds = typeof s?.doubleRounds === 'boolean' ? s.doubleRounds : prev.doubleRounds;
  return { length, speed, modes, doubleRounds };
}

export function buildPlan(settings: RoomSettings): { mode: ModeId; double: boolean }[] {
  const n = LENGTHS[settings.length].rounds;
  const modes: ModeId[] = [];
  let bag: ModeId[] = [];
  let last: ModeId | null = null;
  while (modes.length < n) {
    if (!bag.length) bag = shuffle(settings.modes);
    if (bag[0] === last && bag.length > 1) [bag[0], bag[1]] = [bag[1], bag[0]];
    const m = bag.shift()!;
    modes.push(m);
    last = m;
  }
  const doubles = new Set<number>();
  if (settings.doubleRounds) {
    const k = LENGTHS[settings.length].doubles;
    const candidates = shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1));
    candidates.slice(0, k).forEach((i) => doubles.add(i));
  }
  return modes.map((mode, i) => ({ mode, double: doubles.has(i) }));
}

export class Room {
  players: Player[] = [];
  hostId = '';
  stage: Stage = 'lobby';
  settings: RoomSettings = { length: 'normal', speed: 'normal', modes: [...ALL_MODES], doubleRounds: true };
  plan: { mode: ModeId; double: boolean }[] = [];
  roundIndex = -1;
  round: Round | null = null;
  participants: string[] = [];
  picker = new QuestionPicker();
  endsAt: number | null = null;
  duration = 0;
  results: RoomView['results'] = null;
  final: RoomView['final'] = null;
  continued = new Set<string>();
  lastActivity = Date.now();

  private timer: NodeJS.Timeout | null = null;
  private advanceTimer: NodeJS.Timeout | null = null;
  private hostTimer: NodeJS.Timeout | null = null;
  private gen = 0;
  private chatSeq = 0;
  private broadcastQueued = false;

  constructor(public code: string, private io: Server) {}

  // ------------------------------------------------------------------ players

  get connectedPlayers() {
    return this.players.filter((p) => p.connected && !p.left);
  }

  player(id: string) {
    return this.players.find((p) => p.id === id);
  }

  addPlayer(name: string, avatar: Avatar): Player | string {
    const active = this.players.filter((p) => !p.left);
    const clash = active.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (clash) {
      if (!clash.connected) return clash; // reclaim a disconnected seat with the same name
      return 'השם הזה כבר תפוס בחדר, נסו שם אחר';
    }
    if (active.length >= LIMITS.maxPlayers) return 'החדר מלא (10 שחקנים לכל היותר)';
    const p: Player = {
      id: randomBytes(6).toString('hex'),
      token: randomBytes(18).toString('hex'),
      name,
      avatar,
      score: 0,
      socketId: null,
      connected: false,
      ready: false,
      left: false,
      lastSeen: Date.now(),
      stats: {},
    };
    this.players.push(p);
    if (!this.hostId) this.hostId = p.id;
    return p;
  }

  attach(p: Player, socketId: string) {
    p.socketId = socketId;
    p.connected = true;
    p.lastSeen = Date.now();
    this.lastActivity = Date.now();
    if (this.hostId === p.id && this.hostTimer) {
      clearTimeout(this.hostTimer);
      this.hostTimer = null;
    }
    // host was missing for a while: the first connected player takes over
    const host = this.player(this.hostId);
    if (!host || host.left) this.hostId = p.id;
    this.broadcast();
  }

  detach(p: Player) {
    p.connected = false;
    p.socketId = null;
    p.lastSeen = Date.now();
    if (p.id === this.hostId) {
      if (this.hostTimer) clearTimeout(this.hostTimer);
      this.hostTimer = setTimeout(() => this.transferHostIfGone(), HOST_GRACE_MS);
    }
    this.scheduleAdvanceCheck();
    this.broadcast();
  }

  private transferHostIfGone() {
    this.hostTimer = null;
    const host = this.player(this.hostId);
    if (host && host.connected && !host.left) return;
    const next = this.connectedPlayers[0];
    if (next) {
      this.hostId = next.id;
      this.notice(`👑 המארח החדש: ${next.name}`, "all");
      this.broadcast();
    }
  }

  leave(p: Player) {
    const sock = p.socketId;
    p.connected = false;
    p.socketId = null;
    if (this.stage === 'lobby') this.players = this.players.filter((x) => x !== p);
    else p.left = true;
    if (sock) this.io.sockets.sockets.get(sock)?.leave(this.code);
    if (this.hostId === p.id) {
      const next = this.connectedPlayers[0] ?? this.players.find((x) => !x.left);
      this.hostId = next?.id ?? '';
      if (next) this.notice(`👑 המארח החדש: ${next.name}`, "all");
    }
    this.scheduleAdvanceCheck();
    this.broadcast();
  }

  kick(hostId: string, targetId: string): string | null {
    if (hostId !== this.hostId) return 'רק המארח יכול להוציא שחקנים';
    const t = this.player(targetId);
    if (!t || t.id === hostId) return 'שחקן לא נמצא';
    if (t.socketId) {
      this.io.to(t.socketId).emit('kicked');
    }
    t.token = randomBytes(18).toString('hex'); // invalidate session
    this.leave(t);
    return null;
  }

  updateProfile(p: Player, name: unknown, avatar: unknown): string | null {
    if (this.stage !== 'lobby') return 'אפשר לשנות פרופיל רק בלובי';
    const n = sanitizeName(name);
    if (!n) return 'בחרו כינוי';
    if (this.players.some((x) => x !== p && !x.left && x.name.toLowerCase() === n.toLowerCase())) return 'השם הזה כבר תפוס';
    p.name = n;
    p.avatar = sanitizeAvatar(avatar);
    this.broadcast();
    return null;
  }

  setReady(p: Player, ready: boolean) {
    if (this.stage !== 'lobby') return;
    p.ready = !!ready;
    this.broadcast();
  }

  setSettings(p: Player, s: unknown): string | null {
    if (p.id !== this.hostId) return 'רק המארח יכול לשנות הגדרות';
    if (this.stage !== 'lobby') return 'אי אפשר לשנות הגדרות באמצע משחק';
    this.settings = sanitizeSettings(s, this.settings);
    this.broadcast();
    return null;
  }

  // ------------------------------------------------------------------ flow

  start(p: Player): string | null {
    if (p.id !== this.hostId) return 'רק המארח יכול להתחיל';
    if (this.stage !== 'lobby') return 'המשחק כבר התחיל';
    this.players = this.players.filter((x) => !x.left);
    if (this.connectedPlayers.length < LIMITS.minPlayers) return `צריך לפחות ${LIMITS.minPlayers} שחקנים מחוברים`;
    for (const pl of this.players) {
      pl.score = 0;
      pl.stats = {};
    }
    this.plan = buildPlan(this.settings);
    this.roundIndex = -1;
    this.final = null;
    this.results = null;
    this.nextRound();
    return null;
  }

  private factor() {
    return SPEEDS[this.settings.speed].factor * TIME_SCALE;
  }

  private schedule(ms: number | null, fn: () => void) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const g = ++this.gen;
    if (ms == null) {
      this.endsAt = null;
      this.duration = 0;
      return;
    }
    this.duration = ms;
    this.endsAt = Date.now() + ms;
    this.timer = setTimeout(() => {
      if (g === this.gen) fn();
    }, ms);
  }

  private nextRound() {
    this.round = null;
    this.results = null;
    this.continued.clear();
    this.roundIndex++;
    if (this.roundIndex >= this.plan.length) return this.toFinal();
    this.stage = 'intro';
    this.schedule(DURATIONS.intro * 1000 * TIME_SCALE, () => this.beginRound());
    this.broadcast();
  }

  private beginRound() {
    this.continued.clear();
    const { mode } = this.plan[this.roundIndex];
    this.participants = this.connectedPlayers.map((p) => p.id);
    if (this.participants.length < 2) {
      // not enough people online: pause on results screen until someone comes back
      this.stage = 'results';
      this.results = { roundIndex: this.roundIndex, mode, double: false, deltas: {}, highlights: ['😴 אין מספיק שחקנים מחוברים — הסיבוב דולג'], endsAt: 0, duration: 0 };
      this.schedule(DURATIONS.results * 1000 * TIME_SCALE, () => this.nextRound());
      this.results.endsAt = this.endsAt!;
      this.results.duration = this.duration;
      return this.broadcast();
    }
    const ctx: RoundCtx = {
      participants: this.participants,
      picker: this.picker,
      name: (id) => this.player(id)?.name ?? '???',
      isConnected: (id) => !!this.player(id)?.connected,
      setPhase: (phase, seconds) => this.setPhase(phase, seconds),
      finish: (r) => this.finishRound(r),
    };
    this.stage = 'round';
    this.round = new ROUND_CLASSES[mode](ctx);
    this.round.start();
  }

  private setPhase(phase: string, seconds: number | null) {
    const round = this.round;
    if (!round) return;
    round.phase = phase;
    this.schedule(seconds == null ? null : seconds * 1000 * this.factor(), () => this.advanceRound(round));
    this.broadcast();
    this.scheduleAdvanceCheck();
  }

  private advanceRound(round: Round) {
    if (this.round !== round || this.stage !== 'round') return;
    round.advance();
  }

  private pendingConnected(): string[] {
    if (!this.round) return [];
    return this.round.pending().filter((id) => this.player(id)?.connected);
  }

  /** if nobody is pending, advance shortly (lets the last player see their "sent" state) */
  private scheduleAdvanceCheck() {
    if (this.advanceTimer) clearTimeout(this.advanceTimer);
    this.advanceTimer = setTimeout(() => {
      this.advanceTimer = null;
      if (this.stage === 'round' && this.round && this.pendingConnected().length === 0) {
        this.advanceRound(this.round);
      } else if ((this.stage === 'intro' || this.stage === 'results') && this.connectedPlayers.length > 0 &&
        this.connectedPlayers.every((p) => this.continued.has(p.id))) {
        this.stage === 'intro' ? this.beginRound() : this.nextRound();
      }
    }, ADVANCE_DELAY_MS);
  }

  private finishRound(r: RoundResult) {
    const plan = this.plan[this.roundIndex];
    const mult = plan.double ? 2 : 1;
    const deltas: Record<string, number> = {};
    for (const [id, d] of Object.entries(r.deltas)) {
      const p = this.player(id);
      if (!p) continue;
      deltas[id] = d * mult;
      p.score += d * mult;
    }
    for (const [id, key, n] of r.stats) {
      const p = this.player(id);
      if (p) p.stats[key] = (p.stats[key] ?? 0) + n;
    }
    this.round = null;
    this.stage = 'results';
    this.continued.clear();
    this.schedule(DURATIONS.results * 1000 * TIME_SCALE, () => this.nextRound());
    this.results = {
      roundIndex: this.roundIndex,
      mode: plan.mode,
      double: plan.double,
      deltas,
      highlights: r.highlights,
      endsAt: this.endsAt!,
      duration: this.duration,
    };
    this.broadcast();
  }

  private toFinal() {
    this.schedule(null, () => {});
    this.round = null;
    this.stage = 'final';
    const ranked = this.players
      .filter((p) => !p.left || p.score > 0)
      .slice()
      .sort((a, b) => b.score - a.score);
    let rank = 0;
    let prev = Number.NaN;
    const ranking = ranked.map((p, i) => {
      if (p.score !== prev) rank = i + 1;
      prev = p.score;
      return { playerId: p.id, score: p.score, rank };
    });
    this.final = { ranking, awards: this.computeAwards() };
    this.broadcast();
  }

  private computeAwards(): Award[] {
    const defs: { key: StatKey; title: string; emoji: string; desc: (n: number) => string }[] = [
      { key: 'fooled', title: 'פרס השקרן המקצועי', emoji: '🤥', desc: (n) => `${n} פעמים שחברים נפלו בבלוף` },
      { key: 'controlled', title: 'פרס מושך החוטים', emoji: '🧠', desc: (n) => `${n} מוחות נשלטו` },
      { key: 'caughtSomeone', title: 'פרס עין הנץ', emoji: '🦅', desc: (n) => `${n} חשיפות של מתחזים ושולטים` },
      { key: 'foundTruth', title: 'פרס הגאון האמיתי', emoji: '🎓', desc: (n) => `${n} פעמים האמת זוהתה` },
      { key: 'votesReceived', title: 'פרס הנאום המנצח', emoji: '🎤', desc: (n) => `${n} קולות לטיעונים מטורפים` },
      { key: 'predictions', title: 'פרס קריאת המחשבות', emoji: '🔮', desc: (n) => `${n} ניחושים מדויקים על חברים` },
      { key: 'correctGuesses', title: 'פרס הבלש', emoji: '🕵️', desc: (n) => `${n} כותבים זוהו` },
      { key: 'impostorEscapes', title: 'פרס המתחזה המושלם', emoji: '🎭', desc: (n) => `${n} פעמים בלי להיחשף` },
      { key: 'undetected', title: 'פרס הנינג׳ה', emoji: '🥷', desc: (n) => `${n} שליטות בלי להיתפס` },
    ];
    const awards: Award[] = [];
    for (const d of defs) {
      let best: Player | null = null;
      for (const p of this.players) {
        const v = p.stats[d.key] ?? 0;
        if (v > 0 && (!best || v > (best.stats[d.key] ?? 0))) best = p;
      }
      if (best) awards.push({ playerId: best.id, title: d.title, emoji: d.emoji, description: d.desc(best.stats[d.key]!) });
    }
    return awards.slice(0, 6);
  }

  rematch(p: Player): string | null {
    if (p.id !== this.hostId) return 'רק המארח יכול להתחיל משחק חוזר';
    if (this.stage !== 'final') return 'המשחק עוד לא נגמר';
    this.toLobby();
    return null;
  }

  endEarly(p: Player): string | null {
    if (p.id !== this.hostId) return 'רק המארח יכול לסיים';
    if (this.stage === 'lobby' || this.stage === 'final') return 'אין משחק פעיל';
    this.toFinal();
    return null;
  }

  private toLobby() {
    this.schedule(null, () => {});
    this.players = this.players.filter((x) => !x.left);
    for (const pl of this.players) {
      pl.score = 0;
      pl.ready = false;
      pl.stats = {};
    }
    this.stage = 'lobby';
    this.round = null;
    this.results = null;
    this.final = null;
    this.plan = [];
    this.roundIndex = -1;
    this.broadcast();
  }

  // ------------------------------------------------------------------ actions

  action(p: Player, type: string, payload: unknown): string | null {
    if (this.stage !== 'round' || !this.round) return 'אין סיבוב פעיל';
    if (!this.round.isParticipant(p.id)) return 'אתם תצטרפו מהסיבוב הבא';
    const err = this.round.action(p.id, String(type), payload ?? {});
    if (err) return err;
    this.lastActivity = Date.now();
    this.broadcast();
    this.scheduleAdvanceCheck();
    return null;
  }

  next(p: Player) {
    if (this.stage === 'intro' || this.stage === 'results') {
      this.continued.add(p.id);
      this.broadcast();
      this.scheduleAdvanceCheck();
    }
  }

  chat(p: Player, raw: unknown): string | null {
    if (this.stage !== 'round' || !this.round?.chatEnabled()) return 'הצ׳אט סגור כרגע';
    if (!this.round.isParticipant(p.id)) return 'צופים לא יכולים לכתוב בצ׳אט';
    const text = cleanText(raw, LIMITS.chat);
    if (!text) return null;
    this.round.chat.push({ id: ++this.chatSeq, playerId: p.id, text, ts: Date.now() });
    if (this.round.chat.length > 60) this.round.chat.splice(0, this.round.chat.length - 60);
    this.broadcast();
    return null;
  }

  // ------------------------------------------------------------------ views

  notice(text: string, to: 'all' | string) {
    if (to === 'all') this.io.to(this.code).emit('notice', { text });
    else this.io.to(to).emit('notice', { text });
  }

  /** coalesce many state changes in one tick into a single broadcast */
  broadcast() {
    if (this.broadcastQueued) return;
    this.broadcastQueued = true;
    queueMicrotask(() => {
      this.broadcastQueued = false;
      for (const p of this.players) {
        if (p.socketId && p.connected) this.io.to(p.socketId).emit('state', this.viewFor(p.id));
      }
    });
  }

  viewFor(id: string): RoomView {
    const waiting = this.stage === 'round' ? this.pendingConnected() : [];
    const players: PublicPlayer[] = this.players
      .filter((p) => !p.left)
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        connected: p.connected,
        ready: p.ready,
        isHost: p.id === this.hostId,
        spectating: this.stage === 'round' && !this.participants.includes(p.id),
      }));
    const plan = this.plan[this.roundIndex];
    const participating = this.stage === 'round' && this.participants.includes(id);
    return {
      code: this.code,
      you: id,
      hostId: this.hostId,
      stage: this.stage,
      settings: this.settings,
      players,
      serverNow: Date.now(),
      roundIndex: this.roundIndex,
      totalRounds: this.plan.length,
      intro:
        this.stage === 'intro' && plan
          ? { mode: plan.mode, double: plan.double, endsAt: this.endsAt!, duration: this.duration }
          : null,
      round:
        this.stage === 'round' && this.round && plan
          ? {
              index: this.roundIndex,
              mode: plan.mode,
              double: plan.double,
              endsAt: this.endsAt,
              duration: this.duration,
              waitingOn: waiting,
              done: participating && !waiting.includes(id),
              participating,
              view: participating ? this.round.view(id) : null,
            }
          : null,
      results: this.stage === 'results' ? this.results : null,
      final: this.stage === 'final' ? this.final : null,
      continued: [...this.continued],
    };
  }

  destroy() {
    this.schedule(null, () => {});
    if (this.advanceTimer) clearTimeout(this.advanceTimer);
    if (this.hostTimer) clearTimeout(this.hostTimer);
  }

  /** for debugging / tests */
  describe() {
    return `${this.code} stage=${this.stage} round=${this.roundIndex}/${this.plan.length} ${this.round ? MODES[this.round.mode].name + ':' + this.round.phase : ''}`;
  }
}
