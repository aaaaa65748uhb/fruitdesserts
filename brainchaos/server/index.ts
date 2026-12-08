import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import type { Ack } from '../shared/types';
import { Room, sanitizeAvatar, sanitizeName, TIME_SCALE, type Player } from './room';
import { BANK } from './questions';

const PORT = Number(process.env.PORT ?? 3000);
const ROOM_IDLE_MS = 30 * 60_000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const app = express();
const http = createServer(app);
const io = new Server(http, {
  cors: { origin: process.env.CORS_ORIGIN ?? true },
  pingInterval: 10_000,
  pingTimeout: 8_000,
  maxHttpBufferSize: 16_000,
});

const rooms = new Map<string, Room>();

function newCode(): string {
  for (;;) {
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!rooms.has(c)) return c;
  }
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    rooms: rooms.size,
    players: [...rooms.values()].reduce((n, r) => n + r.connectedPlayers.length, 0),
    questions: Object.fromEntries(Object.entries(BANK).map(([k, v]) => [k, v.length])),
  });
});

app.get('/api/room/:code', (req, res) => {
  const room = rooms.get(String(req.params.code).toUpperCase());
  if (!room) return res.status(404).json({ ok: false });
  res.json({ ok: true, players: room.players.filter((p) => !p.left).length, stage: room.stage });
});

// ---- static client (production build)
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDir = [path.join(here, 'client'), path.join(here, '../dist/client')].find((d) => existsSync(d));
if (clientDir) {
  app.use(express.static(clientDir, { maxAge: '1h', index: false }));
  app.get(/^\/(?!socket\.io|api|health).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDir, 'index.html'));
  });
}

// ---- sockets
interface SockData {
  room?: Room;
  player?: Player;
  bucket: number;
  last: number;
  lastChat: number;
}

function rateOk(d: SockData): boolean {
  const now = Date.now();
  d.bucket = Math.min(25, d.bucket + ((now - d.last) / 1000) * 12);
  d.last = now;
  if (d.bucket < 1) return false;
  d.bucket -= 1;
  return true;
}

function reply(cb: unknown, ack: Ack<any>) {
  if (typeof cb === 'function') cb(ack);
}

function bind(socket: Socket, d: SockData, room: Room, p: Player) {
  if (d.player && d.player !== p && d.room) d.room.detach(d.player);
  // if the seat was connected from another socket (e.g. refreshed tab), kick that socket off it
  if (p.socketId && p.socketId !== socket.id) {
    const old = io.sockets.sockets.get(p.socketId);
    old?.emit('notice', { text: 'התחברתם ממכשיר או לשונית אחרת' });
    old?.leave(room.code);
    if (old) (old.data as SockData).player = undefined;
  }
  d.room = room;
  d.player = p;
  socket.join(room.code);
  room.attach(p, socket.id);
}

io.on('connection', (socket) => {
  const d: SockData = { bucket: 25, last: Date.now(), lastChat: 0 };
  socket.data = d;

  const guard = (handler: (payload: any, cb: unknown) => void) => (payload: any, cb: unknown) => {
    if (typeof payload === 'function') {
      cb = payload;
      payload = {};
    }
    if (!rateOk(d)) return reply(cb, { ok: false, error: 'לאט לאט 🙂 יותר מדי פעולות' });
    try {
      handler(payload ?? {}, cb);
    } catch (e) {
      console.error('handler error', e);
      reply(cb, { ok: false, error: 'שגיאה בשרת' });
    }
  };

  const withPlayer =
    (fn: (room: Room, p: Player, payload: any) => string | null | void) => guard((payload, cb) => {
      if (!d.room || !d.player) return reply(cb, { ok: false, error: 'לא מחוברים לחדר' });
      const err = fn(d.room, d.player, payload);
      reply(cb, err ? { ok: false, error: err } : { ok: true });
    });

  socket.on('room:create', guard((payload, cb) => {
    const name = sanitizeName(payload.name);
    if (!name) return reply(cb, { ok: false, error: 'בחרו כינוי' });
    const code = newCode();
    const room = new Room(code, io);
    rooms.set(code, room);
    const p = room.addPlayer(name, sanitizeAvatar(payload.avatar)) as Player;
    bind(socket, d, room, p);
    reply(cb, { ok: true, data: { code, playerId: p.id, token: p.token } });
  }));

  socket.on('room:join', guard((payload, cb) => {
    const code = String(payload.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const room = rooms.get(code);
    if (!room) return reply(cb, { ok: false, error: 'החדר לא נמצא. בדקו את הקוד' });
    const name = sanitizeName(payload.name);
    if (!name) return reply(cb, { ok: false, error: 'בחרו כינוי' });
    const res = room.addPlayer(name, sanitizeAvatar(payload.avatar));
    if (typeof res === 'string') return reply(cb, { ok: false, error: res });
    if (room.stage === 'lobby') res.avatar = sanitizeAvatar(payload.avatar);
    bind(socket, d, room, res);
    reply(cb, { ok: true, data: { code, playerId: res.id, token: res.token } });
  }));

  socket.on('room:resume', guard((payload, cb) => {
    const room = rooms.get(String(payload.code ?? '').toUpperCase());
    const p = room?.player(String(payload.playerId ?? ''));
    if (!room || !p || p.left || p.token !== payload.token) return reply(cb, { ok: false, error: 'החיבור הקודם פג תוקף' });
    if (payload.onlyIfOffline && p.connected) return reply(cb, { ok: false, error: 'השחקן מחובר ממקום אחר' });
    bind(socket, d, room, p);
    reply(cb, { ok: true, data: { code: room.code, playerId: p.id, token: p.token } });
  }));

  socket.on('room:check', guard((payload, cb) => {
    const room = rooms.get(String(payload.code ?? '').toUpperCase());
    if (!room) return reply(cb, { ok: false, error: 'החדר לא נמצא' });
    reply(cb, { ok: true, data: { players: room.players.filter((p) => !p.left).length, stage: room.stage } });
  }));

  socket.on('room:leave', withPlayer((room, p) => {
    room.leave(p);
    d.room = undefined;
    d.player = undefined;
  }));

  socket.on('lobby:ready', withPlayer((room, p, payload) => room.setReady(p, !!payload.ready)));
  socket.on('lobby:settings', withPlayer((room, p, payload) => room.setSettings(p, payload.settings)));
  socket.on('lobby:kick', withPlayer((room, p, payload) => room.kick(p.id, String(payload.playerId ?? ''))));
  socket.on('lobby:profile', withPlayer((room, p, payload) => room.updateProfile(p, payload.name, payload.avatar)));
  socket.on('lobby:start', withPlayer((room, p) => room.start(p)));
  socket.on('game:action', withPlayer((room, p, payload) => room.action(p, String(payload.type ?? ''), payload.payload)));
  socket.on('game:next', withPlayer((room, p) => room.next(p)));
  socket.on('game:rematch', withPlayer((room, p) => room.rematch(p)));
  socket.on('game:end', withPlayer((room, p) => room.endEarly(p)));
  socket.on('chat:send', withPlayer((room, p, payload) => {
    const now = Date.now();
    if (now - d.lastChat < 700) return 'רגע, לא כל כך מהר 🙂';
    d.lastChat = now;
    return room.chat(p, payload.text);
  }));

  socket.on('disconnect', () => {
    if (d.room && d.player && d.player.socketId === socket.id) d.room.detach(d.player);
  });
});

// ---- cleanup idle rooms
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const anyone = room.players.some((p) => p.connected);
    const idleFor = now - Math.max(room.lastActivity, ...room.players.map((p) => p.lastSeen));
    if (!anyone && idleFor > ROOM_IDLE_MS) {
      room.destroy();
      rooms.delete(code);
    }
  }
}, 60_000).unref();

http.listen(PORT, () => {
  const counts = Object.entries(BANK).map(([k, v]) => `${k}:${v.length}`).join(' ');
  console.log(`🧠 BrainChaos server on :${PORT} (time scale ${TIME_SCALE}) — questions ${counts}`);
  if (!clientDir) console.log('ℹ️  client build not found — run "npm run build" (or use "npm run dev")');
});

export { rooms, io, http };
