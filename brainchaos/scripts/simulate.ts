/**
 * End-to-end multiplayer simulation.
 * Boots the real server (accelerated timers) and connects 5 independent Socket.IO clients
 * that play complete tournaments: every game mode, timers, voting, scoring, reconnection,
 * anti-cheat checks, secret-leak checks, rematch and no-repeat questions.
 *
 *   npm run test:sim
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { io, type Socket } from 'socket.io-client';
import type { Ack, ModeId, RoomView } from '../shared/types';
import { ALL_MODES } from '../shared/types';

const PORT = 3999;
const URL = `http://localhost:${PORT}`;
const NAMES = ['נועה', 'איתי', 'מאיה', 'עומר', 'שירה'];

let failures = 0;
const log = (...a: unknown[]) => console.log(...a);
function check(cond: unknown, msg: string) {
  if (!cond) {
    failures++;
    console.error('  ❌', msg);
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function emit<T = any>(s: Socket, ev: string, payload: unknown = {}): Promise<Ack<T>> {
  return new Promise((res) => s.emit(ev, payload, (a: Ack<T>) => res(a)));
}

interface Bot {
  name: string;
  s: Socket;
  state: RoomView | null;
  playerId: string;
  token: string;
  code: string;
  afk: boolean;
  acted: Set<string>;
  rejections: number;
  seenQuestions: string[];
}

const modesSeen = new Set<ModeId>();
const expectedRejections = { selfVote: 0, duplicate: 0 };

function makeBot(name: string): Bot {
  const s = io(URL, { transports: ['websocket'], forceNew: true, reconnection: false });
  const b: Bot = { name, s, state: null, playerId: '', token: '', code: '', afk: false, acted: new Set(), rejections: 0, seenQuestions: [] };
  wire(b);
  return b;
}

function wire(b: Bot) {
  b.s.on('state', (st: RoomView) => {
    b.state = st;
    auditSecrets(b, st);
    setTimeout(() => act(b).catch((e) => console.error(e)), 20 + Math.random() * 120);
  });
}

/** Make sure the server never leaks secret information to the wrong player */
function auditSecrets(b: Bot, st: RoomView) {
  const v = st.round?.view;
  if (!v) return;
  if (v.mode === 'mindControl') {
    if (!v.isController && v.phase !== 'reveal') check(v.secretTarget === null, `${b.name}: mind-control secret leaked`);
    if (v.phase !== 'reveal') check(v.reveal === null, 'mind-control reveal leaked early');
  }
  if (v.mode === 'wrongQuestion' && v.phase === 'answer') {
    check(v.realQuestion === null && v.answers.length === 0, 'wrong-question leaked answers/real question');
    check(v.reveal === null, 'wrong-question reveal leaked');
  }
  if (v.mode === 'whoWrote' && v.phase === 'guess') {
    check(v.stepReveal === null, 'who-wrote author leaked');
    const raw = JSON.stringify(v);
    check(!raw.includes('authorId'), 'who-wrote authorId present during guess');
  }
  if (v.mode === 'fakeGenius' && v.phase !== 'reveal') {
    check(v.reveal === null, 'fake-genius reveal leaked');
    check(v.options.every((o) => Object.keys(o).sort().join() === 'id,isMine,text'), 'fake-genius option leaks truth/authors');
  }
  if (v.mode === 'defend' && v.phase === 'vote') {
    check(v.entries.every((e) => !('authorId' in e)), 'defend author leaked during vote');
  }
}

const FAKE = ['תפוח אדמה', 'בערך 42', 'פינגווין', 'סבתא שלי', 'מצרים', 'ירוק זוהר', '7 שעות', 'צפרדע', 'הולנד', 'שוקו'];

async function act(b: Bot) {
  const st = b.state;
  if (!st || b.afk) return;
  const me = st.you;
  const others = st.players.filter((p) => p.id !== me).map((p) => p.id);

  if (st.stage === 'intro' || st.stage === 'results') {
    const key = `${st.stage}-${st.roundIndex}`;
    if (!b.acted.has(key) && Math.random() < 0.7) {
      b.acted.add(key);
      await emit(b.s, 'game:next');
    }
    return;
  }
  const r = st.round;
  if (st.stage !== 'round' || !r || !r.participating || !r.view || r.done) return;
  const v = r.view;
  modesSeen.add(v.mode);
  const key = `${r.index}-${v.mode}-${v.phase}-${'step' in v ? v.step : ''}`;
  if (b.acted.has(key)) return;
  b.acted.add(key);
  const send = (type: string, payload: any) => emit(b.s, 'game:action', { type, payload });

  switch (v.mode) {
    case 'mindControl': {
      if (v.phase === 'discuss') {
        b.seenQuestions.push('mc:' + v.question);
        await emit(b.s, 'chat:send', { text: v.isController ? `לדעתי ${v.options[v.secretTarget!]} הכי הגיוני` : 'אני מתלבט/ת...' });
        // anti-cheat: suspecting yourself must fail
        const bad = await send('vote', { option: 0, suspect: me });
        check(!bad.ok, 'self-suspect accepted in mind control');
        if (!bad.ok) expectedRejections.selfVote++;
        await send('readyToVote', {});
      } else if (v.phase === 'vote') {
        const option = v.isController ? v.secretTarget! : Math.floor(Math.random() * v.options.length);
        const ok = await send('vote', { option, suspect: pick(others) });
        check(ok.ok, `mind vote failed: ${ok.error}`);
        const dup = await send('vote', { option: 0, suspect: pick(others) });
        check(!dup.ok, 'duplicate mind vote accepted');
        if (!dup.ok) expectedRejections.duplicate++;
      } else await send('next', {});
      break;
    }
    case 'whoWrote': {
      if (v.phase === 'write') {
        b.seenQuestions.push('ww:' + v.prompt);
        const ok = await send('answer', { text: `${pick(FAKE)} של ${b.name}` });
        check(ok.ok, `who answer failed: ${ok.error}`);
        const dup = await send('answer', { text: 'שוב' });
        check(!dup.ok, 'duplicate who-wrote answer accepted');
        if (!dup.ok) expectedRejections.duplicate++;
      } else if (v.phase === 'guess') {
        if (v.current?.isMine) return;
        const self = await send('guess', { playerId: me });
        check(!self.ok, 'self guess accepted');
        if (!self.ok) expectedRejections.selfVote++;
        const cands = v.candidates.filter((c) => c !== me);
        if (cands.length) {
          const ok = await send('guess', { playerId: pick(cands) });
          check(ok.ok, `guess failed: ${ok.error}`);
        }
      } else await send('next', {});
      break;
    }
    case 'wrongQuestion': {
      if (v.phase === 'answer') {
        const ok = await send('answer', { text: pick(FAKE) });
        check(ok.ok, `wq answer failed: ${ok.error}`);
      } else if (v.phase === 'vote') {
        b.seenQuestions.push('wq:' + v.realQuestion);
        await emit(b.s, 'chat:send', { text: 'מי ענה ' + pick(FAKE) + '?!' });
        const self = await send('vote', { suspect: me });
        check(!self.ok, 'self vote accepted in wrong question');
        if (!self.ok) expectedRejections.selfVote++;
        const ok = await send('vote', { suspect: pick(others) });
        check(ok.ok, `wq vote failed: ${ok.error}`);
      } else await send('next', {});
      break;
    }
    case 'predict': {
      if (v.phase === 'pick') {
        b.seenQuestions.push('pr:' + v.question + v.options.join());
        const ok = await send('pick', { option: Math.floor(Math.random() * v.options.length) });
        check(ok.ok, `pick failed: ${ok.error}`);
        const bad = await send('pick', { option: 99 });
        check(!bad.ok, 'invalid pick accepted');
      } else if (v.phase === 'predict') {
        for (const t of v.targets) {
          const ok = await send('predict', { target: t, option: Math.floor(Math.random() * v.options.length) });
          check(ok.ok, `predict failed: ${ok.error}`);
        }
        const notMine = others.find((o) => !v.targets.includes(o));
        if (notMine) check(!(await send('predict', { target: notMine, option: 0 })).ok, 'predicting non-target accepted');
      } else await send('next', {});
      break;
    }
    case 'defend': {
      if (v.phase === 'write') {
        b.seenQuestions.push('df:' + v.myOpinion);
        const ok = await send('write', { text: `ברור ש${v.myOpinion}, כי ${pick(FAKE)} תמיד צודק` });
        check(ok.ok, `defend write failed: ${ok.error}`);
      } else if (v.phase === 'vote') {
        const mine = v.entries.find((e) => e.isMine);
        if (mine) {
          const self = await send('vote', { entryId: mine.id });
          check(!self.ok, 'self defend vote accepted');
          if (!self.ok) expectedRejections.selfVote++;
        }
        const opts = v.entries.filter((e) => !e.isMine);
        if (opts.length) {
          const ok = await send('vote', { entryId: pick(opts).id });
          check(ok.ok, `defend vote failed: ${ok.error}`);
        }
      } else await send('next', {});
      break;
    }
    case 'fakeGenius': {
      if (v.phase === 'write') {
        b.seenQuestions.push('fg:' + v.question);
        const ok = await send('fake', { text: `${pick(FAKE)} ${b.name}` });
        check(ok.ok, `fake failed: ${ok.error}`);
      } else if (v.phase === 'choose') {
        const mine = v.options.find((o) => o.isMine);
        if (mine) {
          const self = await send('choose', { optionId: mine.id });
          check(!self.ok, 'choosing own lie accepted');
          if (!self.ok) expectedRejections.selfVote++;
        }
        const ok = await send('choose', { optionId: pick(v.options.filter((o) => !o.isMine)).id });
        check(ok.ok, `choose failed: ${ok.error}`);
      } else await send('next', {});
      break;
    }
  }
}

async function waitFor(pred: () => boolean, ms: number, what: string) {
  const t0 = Date.now();
  while (!pred()) {
    if (Date.now() - t0 > ms) {
      check(false, `timeout waiting for ${what}`);
      return false;
    }
    await sleep(50);
  }
  return true;
}

async function startServer(): Promise<ChildProcess> {
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: { ...process.env, PORT: String(PORT), TIME_SCALE: '0.05' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr!.on('data', (d) => process.stderr.write('[server] ' + d));
  await new Promise<void>((res) => child.stdout!.on('data', (d) => String(d).includes('BrainChaos server') && res()));
  return child;
}

async function playTournament(bots: Bot[], label: string, length: 'quick' | 'normal', withChaos: boolean) {
  const host = bots[0];
  log(`\n▶ ${label}`);
  const startScores = () => Object.fromEntries(host.state!.players.map((p) => [p.id, p.score]));

  // non-host may not change settings or start
  check(!(await emit(bots[1].s, 'lobby:settings', { settings: { length: 'marathon' } })).ok, 'non-host changed settings');
  check(!(await emit(bots[1].s, 'lobby:start')).ok, 'non-host started game');
  const set = await emit(host.s, 'lobby:settings', { settings: { length, speed: 'fast', modes: ALL_MODES, doubleRounds: true } });
  check(set.ok, 'host settings failed');
  for (const b of bots) await emit(b.s, 'lobby:ready', { ready: true });
  await waitFor(() => bots.every((b) => b.state?.players.every((p) => p.ready)), 3000, 'all ready');
  if (!bots.every((b) => b.state?.players.every((p) => p.ready)))
    log('  ready debug:', bots.map((b) => b.name + ':' + b.state?.stage + ':' + b.state?.players.map((p) => +p.ready).join('')).join(' '));
  const st = await emit(host.s, 'lobby:start');
  check(st.ok, `start failed: ${st.error}`);
  await waitFor(() => host.state?.stage === 'intro', 3000, 'intro');
  const total = host.state!.totalRounds;
  log(`  rounds: ${total}`);

  let prevScores = startScores();
  let lastResults = -1;
  let chaosDone = !withChaos;
  let afkDone = !withChaos;
  const t0 = Date.now();

  while (host.state?.stage !== 'final') {
    if (Date.now() - t0 > 240_000) {
      check(false, 'tournament took too long');
      break;
    }
    const s = host.state!;
    // score audit after each round
    if (s.stage === 'results' && s.results && s.results.roundIndex !== lastResults) {
      const skipped = s.results.roundIndex !== lastResults + 1;
      lastResults = s.results.roundIndex;
      const now = startScores();
      for (const id of skipped ? [] : Object.keys(now)) {
        const delta = s.results.deltas[id] ?? 0;
        check(now[id] - prevScores[id] === delta, `score mismatch for ${id} in round ${lastResults}`);
      }
      const mult = s.results.double ? 2 : 1;
      for (const d of Object.values(s.results.deltas)) check(d % (25 * mult) === 0, `odd delta ${d}`);
      prevScores = now;
      log(`  ✓ round ${lastResults + 1}/${total} ${s.results.mode}${s.results.double ? ' (x2)' : ''} → ${s.results.highlights[0] ?? ''}`);
    }
    // reconnection test: drop a player mid-round and resume with the saved token
    if (!chaosDone && s.stage === 'round' && s.round && s.roundIndex >= 1) {
      chaosDone = true;
      const b = bots[2];
      const scoreBefore = s.players.find((p) => p.id === b.playerId)!.score;
      log(`  ⚡ disconnecting ${b.name} mid-round (${s.round.mode})`);
      b.s.disconnect();
      await waitFor(() => host.state!.players.find((p) => p.id === b.playerId)?.connected === false, 3000, 'server sees disconnect');
      await sleep(400);
      b.s = io(URL, { transports: ['websocket'], forceNew: true, reconnection: false });
      wire(b);
      await new Promise((r) => b.s.on('connect', () => r(null)));
      const res = await emit(b.s, 'room:resume', { code: b.code, playerId: b.playerId, token: b.token });
      check(res.ok, `resume failed: ${res.error}`);
      const bad = await emit(io(URL, { transports: ['websocket'], forceNew: true }), 'room:resume', { code: b.code, playerId: b.playerId, token: 'nope' });
      check(!bad.ok, 'resume with wrong token accepted');
      await waitFor(() => !!b.state && b.state.you === b.playerId, 3000, 'state after resume');
      check(b.state!.players.find((p) => p.id === b.playerId)!.score === scoreBefore, 'score lost after reconnect');
      check(host.state!.players.find((p) => p.id === b.playerId)?.connected, 'host does not see reconnection');
      log(`  ✓ ${b.name} reconnected with score ${scoreBefore} intact`);
    }
    // AFK test: one player stops acting for a whole round → timers must advance
    if (!afkDone && s.stage === 'round' && s.roundIndex >= 3) {
      afkDone = true;
      const b = bots[4];
      b.afk = true;
      const idx = s.roundIndex;
      log(`  💤 ${b.name} goes AFK for round ${idx + 1}`);
      await waitFor(() => host.state!.roundIndex > idx || host.state!.stage === 'final', 60_000, 'timer-driven advance with AFK player');
      b.afk = false;
      log('  ✓ round advanced by timer while a player was AFK');
    }
    await sleep(40);
  }
  const f = host.state!.final!;
  check(f && f.ranking.length === bots.length, 'final ranking missing players');
  check(f.ranking[0].score >= f.ranking[f.ranking.length - 1].score, 'ranking order');
  log(`  🏆 winner: ${host.state!.players.find((p) => p.id === f.ranking[0].playerId)?.name} with ${f.ranking[0].score}`);
  log(`  awards: ${f.awards.map((a) => a.emoji + ' ' + a.title).join(' | ')}`);
  for (const b of bots) check(b.state?.stage === 'final', `${b.name} not on final screen`);
}

async function main() {
  const server = await startServer();
  try {
    const bots = NAMES.map(makeBot);
    await Promise.all(bots.map((b) => new Promise((r) => b.s.on('connect', () => r(null)))));
    const avatar = { color: 3, shape: 1, eyes: 2, mouth: 4, accessory: 5 };

    const created = await emit<{ code: string; playerId: string; token: string }>(bots[0].s, 'room:create', { name: NAMES[0], avatar });
    check(created.ok && /^[A-Z0-9]{6}$/.test(created.data!.code), 'room create / 6-char code');
    Object.assign(bots[0], created.data);
    log(`room ${created.data!.code}`);

    for (const b of bots.slice(1)) {
      const r = await emit<{ code: string; playerId: string; token: string }>(b.s, 'room:join', { code: created.data!.code.toLowerCase(), name: b.name, avatar });
      check(r.ok, `join failed ${r.error}`);
      Object.assign(b, r.data);
    }
    // duplicate nickname of a connected player is rejected
    const dupe = makeBot('dupe');
    await new Promise((r) => dupe.s.on('connect', () => r(null)));
    check(!(await emit(dupe.s, 'room:join', { code: created.data!.code, name: NAMES[1], avatar })).ok, 'duplicate name accepted');
    check(!(await emit(dupe.s, 'room:join', { code: 'ZZZZZZ', name: 'x', avatar })).ok, 'join to missing room accepted');
    dupe.s.disconnect();

    await waitFor(() => bots.every((b) => b.state?.players.length === 5), 3000, 'lobby with 5 players');
    log('✓ 5 players in lobby');

    await playTournament(bots, 'Quick tournament (all 6 modes, reconnection + AFK chaos)', 'quick', true);
    check(ALL_MODES.every((m) => modesSeen.has(m)), `not all modes were played: ${[...modesSeen].join(',')}`);

    // rematch without a new room
    check(!(await emit(bots[1].s, 'game:rematch')).ok, 'non-host rematch accepted');
    const rm = await emit(bots[0].s, 'game:rematch');
    check(rm.ok, 'rematch failed');
    await waitFor(() => bots.every((b) => b.state?.stage === 'lobby'), 3000, 'back to lobby after rematch');
    check(bots[0].state!.players.every((p) => p.score === 0 && !p.ready), 'scores not reset on rematch');
    check(bots[0].state!.code === created.data!.code, 'room code changed on rematch');
    log('\n✓ rematch: same room, scores reset');

    await playTournament(bots, 'Normal tournament (second game in the same room)', 'normal', false);

    // no repeated questions within the room across both tournaments
    const qs = bots[0].seenQuestions;
    const dupes = qs.filter((q, i) => qs.indexOf(q) !== i);
    check(dupes.length === 0, `questions repeated: ${dupes.join(' | ')}`);
    log(`\n✓ ${qs.length} questions seen by host, no repeats`);
    log(`✓ anti-cheat: ${expectedRejections.selfVote} self-votes and ${expectedRejections.duplicate} duplicate submissions rejected`);
    check(expectedRejections.selfVote > 10 && expectedRejections.duplicate > 5, 'anti-cheat paths not exercised enough');

    // host leaves → host migrates
    await emit(bots[0].s, 'game:rematch');
    await waitFor(() => bots[1].state?.stage === 'lobby', 3000, 'lobby');
    await emit(bots[0].s, 'room:leave');
    await waitFor(() => !!bots[1].state && bots[1].state.hostId !== bots[0].playerId, 3000, 'host migration');
    check(bots[1].state!.players.length === 4, 'left player still listed');
    log('✓ host migration after host left');

    // kick
    const newHost = bots.find((b) => b.playerId === bots[1].state!.hostId)!;
    const victim = bots.find((b) => b !== newHost && b !== bots[0])!;
    let kicked = false;
    victim.s.on('kicked', () => (kicked = true));
    check((await emit(newHost.s, 'lobby:kick', { playerId: victim.playerId })).ok, 'kick failed');
    await waitFor(() => kicked, 2000, 'kicked event');
    check(!(await emit(victim.s, 'room:resume', { code: victim.code, playerId: victim.playerId, token: victim.token })).ok, 'kicked player could resume');
    log('✓ kick works and invalidates the session');

    for (const b of bots) b.s.disconnect();
  } finally {
    server.kill();
  }
  if (failures) {
    console.error(`\n❌ ${failures} check(s) failed`);
    process.exit(1);
  }
  console.log('\n✅ ALL MULTIPLAYER CHECKS PASSED');
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
