const FINALS: Record<string, string> = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };

/** Normalise free text for comparisons (Hebrew aware). */
export function normalize(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[֑-ׇ]/g, '') // niqqud & cantillation
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c] ?? c)
    .replace(/^ה(?=[א-ת]{3,})/, '') // drop leading definite article
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** True when two answers are "the same" (exact after normalising, or a tiny typo on longer words). */
export function sameAnswer(a: string, b: string): boolean {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // numbers must match exactly — "5 ליטר" is not a typo of "2 ליטר"
  const dx = x.replace(/\D/g, '');
  const dy = y.replace(/\D/g, '');
  if (dx !== dy) return false;
  const len = Math.max(x.length, y.length);
  if (len >= 5 && levenshtein(x, y) <= 1) return true;
  return false;
}

/** Clean user supplied text: trim, collapse whitespace, strip control chars, cap length. */
export function cleanText(input: unknown, max: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F​-‏‪-‮⁦-⁩]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}
