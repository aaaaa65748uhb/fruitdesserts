import type { ModeId, TournamentLength, TimerSpeed } from './types';

export interface ModeMeta {
  id: ModeId;
  name: string;
  emoji: string;
  tagline: string;
  rules: string[];
  scoring: string[];
  /** tailwind-friendly gradient stops */
  from: string;
  to: string;
}

export const MODES: Record<ModeId, ModeMeta> = {
  mindControl: {
    id: 'mindControl',
    name: 'שליטה במוח',
    emoji: '🧠',
    tagline: 'מישהו כאן מושך בחוטים...',
    rules: [
      'שחקן אחד מקבל תשובה סודית ויצטרך לגרום לכולם לבחור בה.',
      'מדברים בצ׳אט, משכנעים, מבלבלים.',
      'בסוף כולם מצביעים על תשובה ומנחשים מי השולט.',
    ],
    scoring: ['השולט: +100 על כל מי שבחר בתשובה הסודית', 'השולט: +200 אם לא נתפס', 'מי שזיהה את השולט: +150'],
    from: '#b026ff',
    to: '#ff2bd6',
  },
  whoWrote: {
    id: 'whoWrote',
    name: 'מי כתב את זה?',
    emoji: '🕵️',
    tagline: 'אנונימי. לכאורה.',
    rules: ['כולם עונים בסתר על שאלה מצחיקה.', 'התשובות נחשפות אחת-אחת.', 'מנחשים מי כתב כל תשובה.'],
    scoring: ['ניחוש נכון: +100', 'הכותב: +50 על כל מי שטעה לגביו'],
    from: '#00e5ff',
    to: '#3b82f6',
  },
  wrongQuestion: {
    id: 'wrongQuestion',
    name: 'השאלה הלא נכונה',
    emoji: '🎭',
    tagline: 'מישהו קיבל שאלה אחרת. ואולי זה בכלל אתם.',
    rules: [
      'כולם מקבלים את אותה שאלה — חוץ משחקן אחד שמקבל שאלה דומה אבל שונה.',
      'אף אחד לא יודע מי המתחזה, אפילו לא המתחזה עצמו.',
      'כל התשובות נחשפות, מתווכחים ומצביעים מי קיבל את השאלה האחרת.',
    ],
    scoring: ['הצבעה נכונה על המתחזה: +150', 'המתחזה שלא נתפס: +250'],
    from: '#a3ff12',
    to: '#00c27a',
  },
  predict: {
    id: 'predict',
    name: 'נחש את כולם',
    emoji: '🔮',
    tagline: 'כמה טוב אתם באמת מכירים את החברים?',
    rules: ['בוחרים את התשובה שלכם לשאלה.', 'אחר כך מנחשים מה כל חבר בחר.', 'כל ניחוש נכון שווה נקודות.'],
    scoring: ['כל ניחוש נכון: +100', 'בונוס "קורא מחשבות" לניחוש של כולם: +100'],
    from: '#ffb800',
    to: '#ff5e3a',
  },
  defend: {
    id: 'defend',
    name: 'להגן על הבלתי אפשרי',
    emoji: '⚖️',
    tagline: 'דעה מטורפת. טיעון מבריק.',
    rules: ['כל שחקן מקבל דעה אבסורדית משלו.', 'כותבים את הטיעון הכי משכנע (או הכי מצחיק) בעדה.', 'כולם מצביעים בעילום שם לטיעון הטוב ביותר.'],
    scoring: ['כל קול שקיבלת: +100', 'הטיעון המנצח: +100 בונוס', 'הצבעה לטיעון המנצח: +25'],
    from: '#ff2bd6',
    to: '#ff5e3a',
  },
  fakeGenius: {
    id: 'fakeGenius',
    name: 'גאון מזויף',
    emoji: '🤓',
    tagline: 'האמת מוזרה יותר מהבדיון.',
    rules: ['מקבלים שאלת טריוויה מוזרה.', 'ממציאים תשובה שקרית אמינה.', 'מוצאים את התשובה האמיתית בין כל השקרים.'],
    scoring: ['מציאת האמת: +200', 'כל חבר שנפל בשקר שלך: +100'],
    from: '#00e5ff',
    to: '#a3ff12',
  },
};

export const LENGTHS: Record<TournamentLength, { name: string; rounds: number; doubles: number; desc: string }> = {
  quick: { name: 'מהיר', rounds: 6, doubles: 1, desc: '6 סיבובים · כ-15 דקות' },
  normal: { name: 'רגיל', rounds: 10, doubles: 2, desc: '10 סיבובים · כ-25 דקות' },
  marathon: { name: 'מרתון', rounds: 16, doubles: 4, desc: '16 סיבובים · כ-40 דקות' },
};

export const SPEEDS: Record<TimerSpeed, { name: string; factor: number }> = {
  relaxed: { name: 'רגוע', factor: 1.35 },
  normal: { name: 'רגיל', factor: 1 },
  fast: { name: 'טורבו', factor: 0.7 },
};

/** Phase durations in seconds at "normal" speed */
export const DURATIONS = {
  intro: 8,
  results: 12,
  mindControl: { discuss: 75, vote: 30, reveal: 16 },
  whoWrote: { write: 60, guess: 18, stepReveal: 6 },
  wrongQuestion: { answer: 45, vote: 75, reveal: 14 },
  predict: { pick: 20, predict: 40, reveal: 15 },
  defend: { write: 90, vote: 45, reveal: 16 },
  fakeGenius: { write: 50, choose: 30, reveal: 18 },
};
