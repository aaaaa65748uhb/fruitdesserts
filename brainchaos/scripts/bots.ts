// Simple bots that always play valid moves (used by the visual test).
import { io, type Socket } from 'socket.io-client';
import type { RoomView } from '../shared/types';

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const TEXTS = ['פינגווין עם משקפיים', 'בערך 42', 'סבתא שלי יודעת', 'מצרים העתיקה', 'רק אחרי פיצה', 'זה ברור לגמרי', 'שוקו בשקית'];
const ARGS = [
  'תחשבו על זה רגע: אם זה לא היה נכון, למה כל החתולים בעולם מסכימים איתי? בדיוק.',
  'מדענים מובילים (אני) הוכיחו את זה במעבדה (המטבח) כבר ב-2019.',
  'כל מי שניסה פעם אחת לא חזר אחורה. זה פשוט עובד, ותודו שאתם מקנאים.',
];
const CHAT = ['אני מתלבט בין שתיים', 'מה פתאום, ברור שהשנייה!', 'חשוד…', 'למה אתה כל כך בטוח? 🤨', 'האמת? אין לי מושג', 'לגמרי מסכים'];

export interface SimpleBot {
  s: Socket;
  state: RoomView | null;
  name: string;
}

export function startBot(url: string, name: string, avatar: any): SimpleBot {
  const s = io(url, { transports: ['websocket'], forceNew: true });
  const b: SimpleBot = { s, state: null, name };
  const done = new Set<string>();
  const emit = (ev: string, p: any = {}) => new Promise((r) => s.emit(ev, p, r));
  const act = (type: string, payload: any) => emit('game:action', { type, payload });
  s.on('state', (st: RoomView) => {
    b.state = st;
    setTimeout(async () => {
      const me = st.you;
      if (st.stage === 'lobby') {
        const mine = st.players.find((p) => p.id === me);
        if (mine && !mine.ready && !mine.isHost) emit('lobby:ready', { ready: true });
        return;
      }
      if (st.stage === 'intro' || st.stage === 'results') {
        const k = st.stage + st.roundIndex;
        if (!done.has(k)) {
          done.add(k);
          setTimeout(() => emit('game:next'), 1500 + Math.random() * 1500);
        }
        return;
      }
      const r = st.round;
      if (!r?.view || r.done) return;
      const v = r.view;
      const key = `${r.index}${v.phase}${'step' in v ? v.step : ''}`;
      if (done.has(key)) return;
      done.add(key);
      const others = st.players.filter((p) => p.id !== me && !p.spectating).map((p) => p.id);
      await new Promise((res) => setTimeout(res, 400 + Math.random() * 1200));
      if (/reveal/i.test(v.phase)) {
        setTimeout(() => act('next', {}), 2500 + Math.random() * 2000);
        return;
      }
      switch (v.mode) {
        case 'mindControl':
          if (v.phase === 'discuss') {
            await emit('chat:send', { text: v.isController ? `נראה לי ש"${v.options[v.secretTarget!]}" הכי הגיוני פה` : pick(CHAT) });
            setTimeout(() => act('readyToVote', {}), 1500);
          } else act('vote', { option: v.isController ? v.secretTarget : Math.floor(Math.random() * v.options.length), suspect: pick(others) });
          break;
        case 'whoWrote':
          if (v.phase === 'write') act('answer', { text: pick(TEXTS) + ' ' + b.name });
          else if (v.phase === 'guess' && !v.current?.isMine) act('guess', { playerId: pick(v.candidates.filter((c) => c !== me)) });
          break;
        case 'wrongQuestion':
          if (v.phase === 'answer') act('answer', { text: pick(TEXTS) });
          else {
            await emit('chat:send', { text: pick(CHAT) });
            act('vote', { suspect: pick(others) });
          }
          break;
        case 'predict':
          if (v.phase === 'pick') act('pick', { option: Math.floor(Math.random() * v.options.length) });
          else for (const t of v.targets) await act('predict', { target: t, option: Math.floor(Math.random() * v.options.length) });
          break;
        case 'defend':
          if (v.phase === 'write') act('write', { text: pick(ARGS) });
          else {
            const o = v.entries.filter((e) => !e.isMine);
            if (o.length) act('vote', { entryId: pick(o).id });
          }
          break;
        case 'fakeGenius':
          if (v.phase === 'write') act('fake', { text: pick(TEXTS) });
          else act('choose', { optionId: pick(v.options.filter((o) => !o.isMine)).id });
          break;
      }
    }, 50);
  });
  b.s.on('connect', () => {});
  (b as any).join = (code: string) => emit('room:join', { code, name, avatar });
  return b;
}
