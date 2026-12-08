import { useRef, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Ack, Avatar, RoomView, SessionInfo, Stage } from '../../shared/types';
import { sfx } from './sound';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error' | 'success';
}

interface ClientState {
  connected: boolean;
  everConnected: boolean;
  room: RoomView | null;
  toasts: Toast[];
  /** serverNow - Date.now() */
  offset: number;
  kicked: boolean;
}

let state: ClientState = { connected: false, everConnected: false, room: null, toasts: [], offset: 0, kicked: false };
const listeners = new Set<() => void>();
function set(patch: Partial<ClientState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function useClient<T>(sel: (s: ClientState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}
export const getClient = () => state;

// ---------------------------------------------------------------- sessions
const SS_KEY = 'bc-session';
const LS_KEY = 'bc-sessions';

export function saveSession(s: SessionInfo) {
  sessionStorage.setItem(SS_KEY, JSON.stringify(s));
  const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
  all[s.code] = { ...s, at: Date.now() };
  localStorage.setItem(LS_KEY, JSON.stringify(all));
}
export function clearSession() {
  const s = currentSession();
  sessionStorage.removeItem(SS_KEY);
  if (s) {
    const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    delete all[s.code];
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  }
}
export function currentSession(): SessionInfo | null {
  try {
    return JSON.parse(sessionStorage.getItem(SS_KEY) || 'null');
  } catch {
    return null;
  }
}
function storedSessionFor(code: string): SessionInfo | null {
  try {
    const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    const s = all[code];
    if (s && Date.now() - s.at < 6 * 3600_000) return s;
  } catch {
    /* ignore */
  }
  return null;
}

// ---------------------------------------------------------------- profile
const PROFILE_KEY = 'bc-profile';
export function loadProfile(): { name: string; avatar: Avatar } | null {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  } catch {
    return null;
  }
}
export function saveProfile(p: { name: string; avatar: Avatar }) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

// ---------------------------------------------------------------- socket
export const socket: Socket = io({ transports: ['websocket', 'polling'], reconnectionDelay: 600, reconnectionDelayMax: 3000 });

let toastSeq = 0;
export function toast(text: string, kind: Toast['kind'] = 'info') {
  const t = { id: ++toastSeq, text, kind };
  set({ toasts: [...state.toasts, t].slice(-3) });
  setTimeout(() => set({ toasts: state.toasts.filter((x) => x.id !== t.id) }), 3200);
}

export function emit<T = any>(ev: string, payload: unknown = {}): Promise<Ack<T>> {
  return new Promise((resolve) => {
    if (!socket.connected) {
      resolve({ ok: false, error: 'אין חיבור לשרת, מנסים להתחבר מחדש…' });
      return;
    }
    const timer = setTimeout(() => resolve({ ok: false, error: 'השרת לא ענה, נסו שוב' }), 8000);
    socket.emit(ev, payload, (a: Ack<T>) => {
      clearTimeout(timer);
      resolve(a);
    });
  });
}

/** emit + toast on error */
export async function act(ev: string, payload: unknown = {}): Promise<boolean> {
  const r = await emit(ev, payload);
  if (!r.ok) {
    toast(r.error || 'שגיאה', 'error');
    sfx.error();
  }
  return r.ok;
}

export function gameAction(type: string, payload: unknown = {}) {
  return act('game:action', { type, payload });
}

async function tryResume() {
  const s = currentSession();
  if (s) {
    const r = await emit<SessionInfo>('room:resume', s);
    if (r.ok) return;
    clearSession();
    set({ room: null });
    return;
  }
  // phone browser killed the tab: recover from localStorage if the seat is offline
  const code = codeFromUrl();
  const stored = code ? storedSessionFor(code) : null;
  if (stored) {
    const r = await emit<SessionInfo>('room:resume', { ...stored, onlyIfOffline: true });
    if (r.ok) saveSession(stored);
  }
}

socket.on('connect', () => {
  set({ connected: true, everConnected: true });
  tryResume();
});
socket.on('disconnect', () => set({ connected: false }));
socket.on('state', (room: RoomView) => {
  const prev = state.room;
  set({ room, offset: room.serverNow - Date.now() });
  onRoomChange(prev, room);
});
socket.on('notice', (n: { text: string }) => toast(n.text));
socket.on('kicked', () => {
  clearSession();
  set({ room: null, kicked: true });
  toast('הוצאתם מהחדר על ידי המארח', 'error');
});

export async function createRoom(name: string, avatar: Avatar) {
  const r = await emit<SessionInfo>('room:create', { name, avatar });
  if (r.ok && r.data) {
    saveSession(r.data);
    history.replaceState(null, '', `/r/${r.data.code}`);
  }
  return r;
}

export async function joinRoom(code: string, name: string, avatar: Avatar) {
  const r = await emit<SessionInfo>('room:join', { code, name, avatar });
  if (r.ok && r.data) {
    saveSession(r.data);
    history.replaceState(null, '', `/r/${r.data.code}`);
  }
  return r;
}

export async function leaveRoom() {
  await emit('room:leave');
  clearSession();
  set({ room: null });
  history.replaceState(null, '', '/');
}

export function codeFromUrl(): string | null {
  const m = location.pathname.match(/\/r\/([A-Za-z0-9]{6})/) || location.search.match(/[?&](?:join|room)=([A-Za-z0-9]{6})/);
  return m ? m[1].toUpperCase() : null;
}

export function serverNow() {
  return Date.now() + state.offset;
}

// ---------------------------------------------------------------- reactions (sounds / haptics on transitions)
function onRoomChange(prev: RoomView | null, next: RoomView) {
  if (!prev) return;
  const joined = next.players.filter((p) => !prev.players.some((q) => q.id === p.id));
  if (next.stage === 'lobby' && joined.length) sfx.join();
  if (prev.stage !== next.stage) {
    if (next.stage === 'intro') sfx.whoosh();
    if (next.stage === 'results') sfx.reveal();
    if (next.stage === 'final') sfx.fanfare();
  }
  const pv = prev.round?.view;
  const nv = next.round?.view;
  if (nv && pv && (pv.phase !== nv.phase || ('step' in nv && 'step' in pv && nv.step !== pv.step))) {
    if (/reveal|stepReveal/i.test(nv.phase)) sfx.reveal();
    else sfx.whoosh();
  } else if (nv && !pv) sfx.whoosh();
  if (prev.hostId !== next.hostId && next.hostId === next.you) toast('👑 אתם המארחים עכשיו', 'success');
}

// ---------------------------------------------------------------- stage snapshots
/**
 * Returns the latest room state while it is in `stage`, and keeps returning that last
 * snapshot afterwards — so screens that are animating out never see data from the next stage.
 */
export function useStageRoom(stage: Stage): RoomView {
  const room = useClient((s) => s.room);
  const ref = useRef<RoomView | null>(null);
  if (room && room.stage === stage) ref.current = room;
  return (ref.current ?? room)!;
}
