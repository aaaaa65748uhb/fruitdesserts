// Validates the question database: counts, duplicates, option shapes, and that
// no decoy in Fake Genius accidentally matches the true answer.
import { BANK } from '../server/questions';
import { normalize, sameAnswer } from '../server/text';

let errors = 0;
const fail = (m: string) => {
  errors++;
  console.error('❌', m);
};

const texts = new Map<string, string>();
function uniq(key: string, id: string) {
  const n = normalize(key);
  if (texts.has(n)) fail(`duplicate text ${id} == ${texts.get(n)}: ${key}`);
  texts.set(n, id);
}

let total = 0;
for (const [mode, list] of Object.entries(BANK)) {
  console.log(`${mode.padEnd(14)} ${list.length}`);
  total += list.length;
  if (list.length < 100) fail(`${mode} has fewer than 100 entries`);
}
console.log(`TOTAL          ${total}`);
if (total < 600) fail('fewer than 600 questions');

for (const q of BANK.mindControl) {
  uniq(q.q + q.options.join(), q.id);
  if (q.options.length !== 4) fail(`${q.id} must have 4 options`);
  if (new Set(q.options.map(normalize)).size !== q.options.length) fail(`${q.id} duplicate options`);
}
for (const q of BANK.whoWrote) uniq(q.prompt, q.id);
for (const q of BANK.wrongQuestion) {
  uniq(q.a + q.b, q.id);
  if (normalize(q.a) === normalize(q.b)) fail(`${q.id} identical pair`);
}
for (const q of BANK.predict) {
  uniq(q.q + q.options.join(), q.id);
  if (q.options.length < 2 || q.options.length > 4) fail(`${q.id} needs 2-4 options`);
  if (new Set(q.options.map(normalize)).size !== q.options.length) fail(`${q.id} duplicate options`);
}
for (const q of BANK.defend) uniq(q.opinion, q.id);
for (const q of BANK.fakeGenius) {
  uniq(q.q, q.id);
  for (const d of q.decoys) {
    if ([q.a, ...q.alts].some((t) => sameAnswer(t, d))) fail(`${q.id} decoy "${d}" matches the truth`);
  }
  if (sameAnswer(q.decoys[0], q.decoys[1])) fail(`${q.id} decoys are the same`);
  if (q.a.length > 40) fail(`${q.id} answer too long`);
}

if (errors) {
  console.error(`\n${errors} problem(s) found`);
  process.exit(1);
}
console.log('\n✅ question bank OK');
