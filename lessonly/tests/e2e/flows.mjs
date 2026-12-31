import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { day, out, short, User } from './kit.mjs';

const text = (l) => l.innerText().then((t) => t.replace(/[\u200e\u200f\u2066-\u2069\u00a0]/g, (c) => (c === '\u00a0' ? ' ' : '')));
/** Waits until the element shows every part. */
const has = async (locator, ...parts) => {
  for (let i = 0; ; i++) {
    const t = await text(locator), miss = parts.find((p) => !(p instanceof RegExp ? p.test(t) : t.includes(p)));
    if (miss === undefined) return;
    if (i > 50) assert.fail(`missing "${miss}" in: ${t.replace(/\s+/g, ' ').slice(0, 500)}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};
const wa = async (u) => { const h = await u.top().getByRole('link', { name: 'שליחה בוואטסאפ' }).getAttribute('href'); return { href: h, text: new URL(h).searchParams.get('text') }; };
const saved = async (p, act, name) => { const [d] = await Promise.all([p.waitForEvent('download'), act()]); const f = join(out, name); await d.saveAs(f); return f; };

const SCREENS = ['/', '/calendar?view=day', '/calendar?view=week', '/calendar?view=month', '/calendar?view=list', '/students', '/homework', '/payments', '/payments?tab=debts', '/reports', '/settings'];

/** Sign-up, recovery code, signing in and out, password change, deleting the account. */
export async function account(b, url) {
  const u = await User.open(b, url, { name: 'account' }), { p } = u;
  await p.goto(url);
  await p.getByRole('button', { name: 'פתיחת חשבון' }).click();
  await p.getByRole('alert').first().waitFor();
  await p.getByLabel(/^שם/).fill('רות מור');
  await p.getByLabel('אימייל').fill('ruth@example.com');
  await p.getByLabel('סיסמה').fill('short');
  await p.keyboard.press('Enter');
  await p.locator('.error').first().waitFor();
  await p.getByLabel('סיסמה').fill('long-enough-1');
  await p.keyboard.press('Enter');
  const code = await u.top().locator('output.code').innerText();
  assert.match(code, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/);
  assert.ok(readFileSync(await saved(p, () => u.press('שמירה כקובץ'), 'code.txt'), 'utf8').includes(code));
  await u.press('העתקה');
  await u.toast('הקוד הועתק');
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), code);
  await u.press('שמרתי את הקוד');
  await u.see('היומן מוכן לשיעור הראשון');

  await u.nav('הגדרות');
  await u.click('יציאה', true);
  await p.getByText('טוב לראות אותך שוב').waitFor();
  await p.getByLabel('אימייל').fill('ruth@example.com');
  await p.getByLabel('סיסמה').fill('not-the-password');
  await p.keyboard.press('Enter');
  await p.locator('[role=alert]').first().waitFor();
  await p.getByRole('button', { name: 'שכחתי סיסמה' }).click();
  await p.getByLabel('קוד שחזור').fill(code.toLowerCase());
  await p.getByLabel('סיסמה חדשה').fill('brand-new-pass');
  await p.getByRole('button', { name: 'שמירה וכניסה' }).click();
  const second = await u.top().locator('output.code').innerText();
  assert.notEqual(second, code);
  await u.press('שמרתי את הקוד'); await u.noSheet();

  await u.nav('הגדרות');
  await u.click('החלפת סיסמה');
  await p.getByLabel('הסיסמה הנוכחית').fill('brand-new-pass');
  await p.getByLabel('סיסמה חדשה').fill('third-password');
  await u.click('החלפה', true);
  await u.toast('הסיסמה הוחלפה');
  await u.click('קוד שחזור חדש');
  await p.getByLabel('הסיסמה הנוכחית').fill('third-password');
  await u.click('יצירת קוד');
  assert.notEqual(await u.top().locator('output.code').innerText(), second);
  await u.press('שמרתי את הקוד'); await u.noSheet();
  await u.click('מחיקת החשבון');
  await p.getByLabel('הסיסמה הנוכחית').fill('third-password');
  await u.click('מחיקה לצמיתות');
  await p.getByLabel('סיסמה').waitFor();
  await p.getByLabel('אימייל').fill('ruth@example.com');
  await p.getByLabel('סיסמה').fill('third-password');
  await p.keyboard.press('Enter');
  await p.locator('[role=alert]').first().waitFor();
  await u.close('account');
}

/** The daily round: student, lesson, "finish lesson", payment, homework, sharing. */
export async function daily(b, url) {
  const u = await User.open(b, url, { name: 'daily' }), { p } = u;
  await u.signUp('דנה', 'daily@example.com');
  await u.nav('תלמידים');
  await u.see('תלמיד חדש');
  await u.click('תלמיד חדש');
  await u.sheet('תלמיד חדש');
  await u.press('הוספת התלמיד');
  await u.see('איך קוראים לתלמיד?', u.top());
  await u.fill('שם מלא', 'נועה לוי');
  await u.fill('טלפון', '050-123-4567');
  await u.fill('אימייל', 'noa@example.com');
  await u.fill('מקצוע לימוד', 'מתמטיקה');
  await u.fill('מחיר לשיעור', '180');
  await u.fill('הערות', 'כיתה י׳, לקראת בגרות');
  await u.press('הוספת התלמיד');
  await p.waitForURL(/students\/[0-9a-f-]{36}/); await u.noSheet();
  await has(u.main(), 'נועה לוי', 'מתמטיקה', '180', 'לא נקבע');
  assert.match(await u.main().getByRole('link', { name: 'וואטסאפ' }).getAttribute('href'), /972501234567/);

  // Two lessons today: one that already started, one later.
  await u.click('שיעור', true);
  await u.sheet('שיעור חדש');
  await u.fill('שעה', '11:30');
  assert.equal(await u.top().getByLabel('מחיר').inputValue(), '180');
  await u.press('קביעת השיעור');
  await u.toast('השיעור נקבע להיום, 11:30'); await u.noSheet();
  await p.keyboard.press('n');
  await u.sheet('שיעור חדש');
  await u.pickStudent('נועה');
  await u.fill('שעה', '18:00');
  await u.press('קביעת השיעור');
  await u.toast('18:00'); await u.noSheet();

  // The central feature: five short questions, one save.
  await u.nav('היום');
  await u.see('השיעורים של היום');
  // The big button belongs to the 11:30 lesson, not to the one that has not begun.
  await has(p.locator('.next'), 'נועה לוי');
  await u.click('סיום שיעור ותיעוד');
  await has(await u.sheet('סיום שיעור ותיעוד'), '11:30');
  await u.fill('מה למדנו היום?', 'משוואות עם שני נעלמים');
  await u.choose('ניתנו שיעורי בית?', 'כן');
  await u.press('שמירה', true); // homework without details is refused
  await u.top().locator('.error').first().waitFor();
  await u.fill('מה שיעורי הבית?', 'עמוד 42, תרגילים 3 עד 8');
  await u.choose('תאריך הגשה', 'בעוד שבוע');
  await u.choose('התשלום התקבל?', 'כן');
  await u.choose('אמצעי תשלום', 'Bit');
  await u.press('שמירה', true);
  await u.sheet('נשמר. לשלוח סיכום?');
  const share = await wa(u);
  assert.match(share.href, /972501234567/);
  for (const part of ['נועה', 'משוואות עם שני נעלמים', 'עמוד 42', 'דנה']) assert.ok(share.text.includes(part), `the summary misses ${part}`);
  await u.fill('ההודעה', 'נוסח שלי');
  assert.equal((await wa(u)).text, 'נוסח שלי');
  await u.press('העתקה');
  await u.toast('ההודעה הועתקה');
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), 'נוסח שלי');
  await u.press('לא עכשיו'); await u.noSheet();

  // Diary, student file, homework and payments all show it.
  await has(p.locator('.stats'), '180');
  await has(p.locator('.page').first(), 'התקיים', 'שולם');
  await u.nav('תשלומים');
  await has(u.main(), 'נועה לוי', 'Bit', '180');
  await u.nav('שיעורי בית');
  await has(u.main(), 'עמוד 42', 'ממתין');
  await u.nav('תלמידים');
  await p.locator('a.tr').first().click();
  await u.see('משוואות עם שני נעלמים');
  await has(p.locator('.stats'), /יתרת חוב\s*₪?\s*0/);

  // The same lesson again: edit the text, mark as unpaid, take a partial payment, then the rest.
  await u.click(/משוואות עם שני נעלמים/);
  await u.sheet('נועה לוי');
  await u.press('עריכת התיעוד');
  await u.sheet('סיום שיעור ותיעוד');
  assert.equal(await u.top().getByLabel('מה למדנו היום?').inputValue(), 'משוואות עם שני נעלמים');
  await u.press(/נושאים, מה לשפר/);
  await u.fill('מה צריך לשפר?', 'סימני מינוס');
  await u.press('שמירה', true);
  await u.sheet('נשמר. לשלוח סיכום?');
  assert.ok((await wa(u)).text.includes('סימני מינוס'));
  await u.press('לא עכשיו');
  await u.sheet('נועה לוי');
  await u.choose('תשלום', 'לא שולם');
  await u.toast('השיעור סומן כלא שולם');
  await u.press('תשלום חלקי');
  await u.sheet('רישום תשלום');
  await u.fill('סכום', '100');
  await u.choose('אמצעי תשלום', 'מזומן');
  await u.press('רישום התשלום');
  await u.toast('נרשם תשלום');
  await u.sheet('נועה לוי');
  await has(u.top(), 'שולם', '100', 'מתוך');
  await u.choose('תשלום', /^שולם/);
  await has(u.top().locator('.pay-how'), '80');
  await u.choose('אמצעי תשלום', 'PayBox');
  await u.toast('נרשם תשלום של');
  await u.top().locator('.tags').getByText('שולם', { exact: true }).waitFor();
  await u.press('סגירה'); await u.noSheet();
  await u.main().getByRole('group', { name: 'חלקי התיק' }).getByRole('button', { name: 'תשלומים' }).click();
  await has(u.main(), 'PayBox', 'מזומן', '80', '100');
  assert.equal((await u.get('/api/debts')).length, 0);

  // Reminder for the later lesson.
  await u.nav('היום');
  await u.click(/תזכורת בוואטסאפ/);
  await u.sheet('תזכורת לשיעור');
  assert.ok((await wa(u)).text.includes('18:00'));
  await p.keyboard.press('Escape'); await u.noSheet();
  await p.screenshot({ path: join(out, 'daily.png'), fullPage: true });
  await u.close('daily');
}

/** Everything that happens in the diary. */
export async function diary(b, url) {
  const u = await User.open(b, url, { name: 'diary' }), { p } = u;
  await u.signUp('יעל', 'diary@example.com');
  await u.nav('יומן');
  await p.keyboard.press('n');
  await u.sheet('שיעור חדש');
  await u.press('קביעת השיעור');
  await u.see('לאיזה תלמיד השיעור?', u.top());
  await u.top().getByRole('combobox').fill('איתי ברק');
  await u.top().getByRole('option', { name: /איתי ברק/ }).click();
  await u.see('תלמיד חדש', u.top());
  await u.fill('טלפון', '0521112233');
  await u.fill('תאריך', day(1));
  await u.see('מחר', u.top());
  await u.fill('שעה', '16:00');
  await u.choose('משך השיעור', '45');
  await u.fill('מחיר', '120');
  await u.choose('חזרה', 'כל שבוע');
  await u.fill('מספר שיעורים', '4');
  await u.press('קביעת השיעור');
  await u.toast('נקבעו 4 שיעורים'); await u.noSheet();
  assert.deepEqual((await u.get('/api/lessons')).map((l) => [l.date, l.start_min, l.duration, l.price]), [1, 8, 15, 22].map((n) => [day(n), 960, 45, 12000]));

  // A clash is reported first, and saved only when confirmed.
  await p.keyboard.press('n');
  await u.pickStudent('איתי');
  await u.fill('תאריך', day(1));
  await u.fill('שעה', '16:15');
  await u.press('קביעת השיעור');
  await u.see('השעה תפוסה', u.top());
  assert.equal((await u.get('/api/lessons')).length, 4);
  await u.press('לשמור בכל זאת');
  await u.toast('השיעור נקבע למחר, 16:15'); await u.noSheet();

  // All four views show it.
  const view = (v) => u.main().getByRole('group', { name: 'תצוגה' }).getByRole('button', { name: v, exact: true }).click();
  await p.goto(`${url}/calendar?view=day&date=${day(1)}`);
  await p.locator('.block').nth(1).waitFor();
  assert.equal(await p.locator('.block').count(), 2);
  await view('שבוע'); await p.locator('.block').first().waitFor();
  await view('חודש'); await p.locator('.cell .chip').first().waitFor();
  await view('רשימה'); await u.see('איתי ברק');
  await view('יום');
  await p.locator('.block').first().waitFor();

  // Drag to another hour with the mouse, then undo.
  const block = p.locator('.block').first(), box = await block.boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + 15); await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2, box.y - 60, { steps: 5 }); await p.mouse.move(box.x + box.width / 2, box.y + 15 - 120, { steps: 5 }); await p.mouse.up();
  await u.toast('עבר למחר, 14:00');
  assert.ok((await u.get('/api/lessons')).some((l) => l.start_min === 840));
  await p.locator('.toasts').getByRole('button', { name: 'ביטול' }).first().click();
  await u.toast('עבר למחר, 16:00');
  assert.ok(!(await u.get('/api/lessons')).some((l) => l.start_min === 840));
  assert.equal(await p.locator('.sheet').count(), 0, 'dragging must not open the lesson');

  // A press on an empty hour starts a lesson at that hour.
  const col = await p.locator('.col').boundingBox();
  await p.mouse.click(col.x + 40, col.y + 60 * 2 + 5);
  await u.sheet('שיעור חדש');
  assert.equal(await u.top().getByLabel('שעה').inputValue(), '10:00');
  await p.keyboard.press('Escape'); await u.noSheet();

  // Edit: move this lesson and the following ones to another hour.
  await p.locator('.block').first().click();
  await u.press('עריכה והזזה');
  await u.sheet('עריכה והזזה');
  await u.fill('שעה', '12:00');
  await u.top().getByRole('button', { name: /הבאים/ }).click();
  await u.press('שמירת השינויים');
  await u.toast('עודכנו 4 שיעורים');
  assert.equal((await u.get('/api/lessons')).filter((l) => l.start_min === 720).length, 4);

  // Did not take place, charged anyway: it becomes a debt.
  await u.sheet('איתי ברק');
  await u.press('לא התקיים');
  await u.sheet('השיעור לא התקיים');
  await u.fill('סיבה', 'הודעה ברגע האחרון');
  await u.top().getByRole('switch').click();
  await u.press('שמירה', true);
  await u.toast('סומן שהשיעור לא התקיים');
  await u.sheet('איתי ברק');
  await has(u.top(), 'הודעה ברגע האחרון', 'לא שולם');
  assert.equal((await u.get('/api/debts'))[0].debt, 12000);
  await u.press('החזרה ליומן');
  await u.toast('השיעור חזר ליומן');
  assert.equal((await u.get('/api/debts')).length, 0);

  // Took place, without notes; then back.
  await u.press('התקיים, בלי תיעוד');
  await u.toast('סומן שהשיעור התקיים');
  await u.press('החזרה למתוכנן');
  await u.toast('השיעור חזר למצב מתוכנן');

  // Cancel the rest of the series, then delete a single lesson.
  await u.press('ביטול שיעור');
  await u.sheet('ביטול שיעור');
  await u.top().getByRole('button', { name: /הבאים/ }).click();
  await u.press('לבטל את השיעור');
  await u.toast('בוטלו 4 שיעורים');
  await u.sheet('איתי ברק');
  await u.press('מחיקה', true);
  await u.sheet('למחוק את השיעור?');
  await u.press('מחיקה', true);
  await u.toast('השיעור נמחק'); await u.noSheet();
  assert.equal((await u.get('/api/lessons')).length, 4);
  await u.see(/./);

  // Moving between weeks and back to today; filters of the list.
  await view('שבוע');
  await has(p.locator('h1').first(), '–');
  const title = await text(p.locator('h1').first());
  await u.click('השבוע הבא').catch(() => u.main().getByRole('button', { name: /הבא/ }).first().click());
  await p.waitForFunction((t) => document.querySelector('h1').innerText.replace(/[\u200e\u200f\u2066-\u2069]/g, '') !== t, title);
  await u.click('היום', true);
  await has(p.locator('h1').first(), title);
  await view('רשימה');
  await u.main().getByLabel('סטטוס').selectOption({ label: 'בוטל' });
  await has(u.main(), 'איתי ברק');
  await u.main().getByLabel('סטטוס').selectOption({ label: 'התקיים' });
  await u.see('אין שיעורים שמתאימים לסינון');
  await u.close('diary');
}

/** Homework, search, progress notes, archive and deletion. */
export async function records(b, url) {
  const u = await User.open(b, url, { name: 'records', dark: true }), { p } = u;
  await u.signUp('אורי', 'records@example.com');
  const s = await u.addStudent('מאיה כהן-שלום', { subject: 'אנגלית' }), s2 = await u.addStudent('עידו מזרחי', { subject: 'פיזיקה' });
  const l = await u.addLesson(s, day(-3), 960);
  await u.send('POST', `/api/lessons/${l}/finish`, { learned: 'Present Perfect', improve: 'הגייה', homework: null, payment: null });
  await u.reload();

  await u.nav('שיעורי בית');
  await u.click('משימה חדשה');
  await u.sheet('שיעורי בית חדשים');
  await u.pickStudent('מאיה');
  await u.press('הוספת המשימה');
  await u.see('מה המשימה?', u.top());
  await u.fill('המשימה', 'לכתוב חיבור של 120 מילים');
  await u.fill('ניתן בתאריך', day(-3));
  await u.fill('להגשה עד', day(-1));
  await u.see('אתמול', u.top());
  await u.press('הוספת המשימה');
  await u.toast('שיעורי הבית נרשמו'); await u.noSheet();
  await has(u.main(), 'באיחור');
  const filter = (v) => u.main().getByRole('group', { name: 'סטטוס' }).getByRole('button', { name: v }).click();
  await filter('באיחור'); await u.see('לכתוב חיבור');
  await filter('נבדק'); await u.gone('לכתוב חיבור');
  await filter('הכול'); await u.see('לכתוב חיבור');
  await u.click('הוגש', true);
  await u.toast('סומן כהוגש');
  await u.nav('היום');
  await u.click('בדיקה', true);
  await u.sheet('בדיקת שיעורי בית');
  await u.fill('ציון', '92');
  await u.fill('הערות על ההגשה', 'עבודה יפה');
  await u.press('סיום בדיקה');
  await u.toast('הבדיקה נשמרה'); await u.noSheet();
  await u.see('אין הגשות שמחכות.');

  // The student's file: progress diary with edit, delete and undo.
  await p.goto(`${url}/students/${s}?tab=progress`);
  await has(u.main(), '92', 'הגייה');
  await p.getByLabel(/רישום/).first().fill('מדברת בלי לתרגם');
  await p.locator('.note-form').getByRole('button').click();
  await p.locator('.notes').getByText('מדברת בלי לתרגם').waitFor();
  await u.click('עריכת הרישום');
  await p.getByLabel('עריכת הרישום').fill('מדברת בלי לתרגם בראש');
  await u.click('שמירה', true);
  await p.locator('.notes').getByText('בלי לתרגם בראש').waitFor();
  await u.click('מחיקת הרישום');
  await u.toast('הרישום נמחק');
  await p.locator('.toasts').getByRole('button', { name: 'ביטול' }).last().click();
  await p.locator('.notes').getByText('בלי לתרגם בראש').waitFor();
  await p.getByRole('group', { name: 'חלקי התיק' }).getByRole('button', { name: 'שיעורי בית' }).click();
  await has(u.main(), 'ציון 92', 'עבודה יפה');
  await u.click(/לכתוב חיבור/);
  await u.fill('המשימה', 'לכתוב חיבור של 150 מילים');
  await u.press('שמירת השינויים');
  await u.toast('המשימה עודכנה'); await u.noSheet();
  await u.see('150 מילים');

  // Search finds every kind of record.
  const search = async (q, ...parts) => { await u.top().getByRole('searchbox').fill(q); for (const x of parts) await u.top().locator('.results').getByText(x).first().waitFor(); };
  await p.keyboard.press('/');
  await u.sheet('חיפוש');
  await search('מאיה', 'תלמידים', 'שיעורים');
  await search('Present', 'מאיה כהן-שלום');
  await search('150 מילים', 'שיעורי בית');
  await search('%', 'לא נמצא דבר');
  await search('עידו', 'עידו מזרחי');
  await p.keyboard.press('Escape'); await u.noSheet().catch(() => {});
  if (await p.locator('.sheet').count()) { await p.keyboard.press('Escape'); await u.noSheet(); }

  // Edit, archive, bring back, filter, delete.
  await u.click('עריכה', true);
  await u.fill('טלפון', '03-1234567');
  await u.press('שמירת השינויים');
  await u.toast('הפרטים עודכנו'); await u.noSheet();
  await u.click('העברה לארכיון');
  await u.see('בארכיון');
  await u.nav('תלמידים');
  await u.see('עידו מזרחי');
  assert.equal(await u.main().getByText('מאיה').count(), 0);
  await u.main().locator('select').first().selectOption({ label: 'בארכיון' });
  await u.main().getByText('מאיה כהן-שלום').click();
  await u.click(/החזרה/);
  await u.gone('בארכיון');
  await u.click('מחיקת התלמיד');
  await u.sheet('למחוק את מאיה כהן-שלום?');
  assert.ok(await u.top().getByRole('button', { name: 'מחיקה לצמיתות' }).isDisabled());
  await u.top().getByRole('textbox').fill('מאיה כהן-שלום');
  await u.press('מחיקה לצמיתות');
  await u.toast('התלמיד נמחק');
  await p.waitForURL(/\/students$/);
  assert.deepEqual((await u.get('/api/students?show=all')).map((x) => x.id), [s2]);
  assert.equal((await u.get('/api/homework')).length, 0);
  await u.close('records');
}

/** Payments, debts, reports, Excel, backup, restore and settings. */
export async function money(b, url) {
  const u = await User.open(b, url, { name: 'money' }), { p } = u;
  await u.signUp('גיל', 'money@example.com');
  const s = await u.addStudent('תמר גולן');
  for (const n of [-9, -6, -3]) await u.send('POST', `/api/lessons/${await u.addLesson(s, day(n), 960)}/status`, { status: 'completed' });
  await u.reload();
  await u.nav('תשלומים');
  await u.main().getByRole('button', { name: 'חובות פתוחים' }).click();
  await has(u.main(), 'תמר גולן', '450', '3 שיעורים');
  await u.click('תזכורת', true);
  await u.sheet('תזכורת לתשלום');
  assert.match((await wa(u)).text, /450/);
  await p.keyboard.press('Escape'); await u.noSheet();
  await u.click('התקבל תשלום');
  await u.sheet('רישום תשלום');
  await u.fill('סכום', 'שטויות');
  await u.press('רישום התשלום');
  await u.top().locator('.error').first().waitFor();
  await u.fill('סכום', '200');
  await u.choose('אמצעי תשלום', 'העברה בנקאית');
  await u.fill('התקבל בתאריך', day(-1));
  await u.fill('הערה', 'חלק ראשון');
  await u.press('רישום התשלום');
  await u.toast('נרשם תשלום'); await u.noSheet();
  await has(u.main(), '250');
  assert.deepEqual((await u.get('/api/lessons')).map((l) => l.pay_status), ['paid', 'partial', 'unpaid']);
  await u.main().getByRole('button', { name: 'התקבלו' }).click();
  await u.main().getByLabel('תקופה').selectOption({ label: 'כל הזמן' });
  await u.click(/תמר גולן/);
  await u.sheet('עריכת תשלום');
  await u.fill('סכום', '450');
  await u.choose('אמצעי תשלום', 'אשראי');
  await u.press('שמירת השינויים');
  await u.toast('התשלום עודכן'); await u.noSheet();
  await has(u.main(), 'אשראי', '450');
  assert.equal((await u.get('/api/debts')).length, 0);
  await u.main().getByLabel('אמצעי תשלום').selectOption({ label: 'מזומן' });
  await u.see('אין תשלומים בתקופה הזו');
  await u.main().getByLabel('אמצעי תשלום').selectOption({ label: 'כל האמצעים' });
  await u.main().getByLabel('תלמיד או הערה').fill('חלק ראשון');
  await u.see('תמר גולן');

  // Reports: numbers, tooltip, choosing a month, table, Excel.
  await u.nav('דוחות');
  const year = await u.get(`/api/reports?year=${day(-1).slice(0, 4)}`);
  assert.equal(year.totals.received, 45000);
  if (day(-1).slice(0, 4) !== day().slice(0, 4)) await u.main().getByLabel('שנה').selectOption(day(-1).slice(0, 4));
  await has(p.locator('.stats').first(), '450');
  const month = Number(day(-1).slice(5, 7));
  const bar = p.locator('.chart').first().getByRole('button').nth(month - 1);
  await bar.hover();
  await p.locator('.tip').first().waitFor();
  await has(p.locator('.tip').first(), '450');
  await bar.click();
  assert.equal(await u.main().getByLabel('חודש', { exact: true }).inputValue(), String(month));
  await u.main().getByRole('button', { name: 'חזרה לכל השנה' }).click();
  await p.locator('summary').click();
  await has(p.locator('details table'), '450');
  const sheet = unzipSync(readFileSync(await saved(p, () => u.main().getByRole('link', { name: 'Excel' }).click(), 'report.xlsx')));
  const cells = Object.entries(sheet).filter(([k]) => /sheet\d|sharedStrings/.test(k)).map(([, v]) => strFromU8(v)).join('');
  for (const x of ['תמר גולן', '<v>450</v>', 'אשראי']) assert.ok(cells.includes(x), `the Excel file misses ${x}`);
  await p.emulateMedia({ media: 'print' });
  assert.equal(await p.locator('.side').isVisible(), false);
  await p.emulateMedia({ media: null });

  // Backup, delete, restore from the file, restore the automatic copy.
  await u.nav('הגדרות');
  const file = await saved(p, () => u.main().getByRole('link', { name: /הורדת גיבוי מלא|שמירת גיבוי/ }).click(), 'backup.json');
  assert.ok(!/password|scrypt|token/i.test(readFileSync(file, 'utf8')), 'the backup must not hold secrets');
  await u.send('DELETE', `/api/students/${s}`, {});
  await u.addStudent('נוסף אחרי הגיבוי');
  assert.equal((await u.get('/api/students')).length, 1);
  await p.getByLabel('קובץ גיבוי').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await u.toast('זה לא קובץ גיבוי');
  await p.getByLabel('קובץ גיבוי').setInputFiles(file);
  await u.see('להחליף את כל הנתונים הנוכחיים?');
  await u.click('להחליף ולשחזר');
  await u.toast('שוחזרו תלמיד אחד, 3 שיעורים, תשלום אחד');
  assert.deepEqual((await u.get('/api/lessons')).map((l) => l.pay_status), ['paid', 'paid', 'paid']);
  await u.see('לפני שחזור');
  await u.main().getByRole('button', { name: /^שחזור העותק/ }).first().click();
  await u.click('ביטול', true);

  // Settings are used right away.
  await u.main().getByLabel('מחיר לשיעור').fill('220');
  await u.main().getByLabel('איך משלמים לך?').fill('Bit למספר 050-0000000');
  await u.click('שמירה', true);
  await u.toast('ההגדרות נשמרו');
  await u.main().locator('select').first().selectOption('60');
  await p.waitForTimeout(300);
  assert.equal((await u.get('/api/me')).settings.lesson_reminder_min, 60);
  await u.main().getByRole('group', { name: 'מראה' }).getByRole('button', { name: 'כהה' }).click();
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark');
  await u.reload();
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark');
  await u.nav('תלמידים');
  await u.click('תלמיד חדש');
  assert.equal(await u.top().getByLabel('מחיר לשיעור').inputValue(), '220');
  await p.keyboard.press('Escape'); await u.noSheet();
  await u.close('money');
}

/** Every screen fits a small phone, empty and with long texts. */
export async function narrow(b, url) {
  const u = await User.open(b, url, { name: 'narrow', phone: true }), { p } = u;
  await u.signUp('שיר', 'narrow@example.com');
  for (const x of SCREENS) { await p.goto(url + x); await p.locator('h1').first().waitFor(); await u.fits(`empty ${x}`); }

  const id = await u.addStudent('אלכסנדרה בן-אברהם ויסוצקי הכהן', { email: `${'long'.repeat(12)}@example.com`, notes: 'x'.repeat(200) });
  await u.addLesson(id, day(), 1080);
  for (const n of [-2, -4]) await u.send('POST', `/api/lessons/${await u.addLesson(id, day(n), 600, { price: 123456700 / 100 })}/finish`, { learned: 'שיעור ארוך מאוד '.repeat(12), improve: 'דיוק', homework: { details: 'https://example.com/'.padEnd(140, 'a'), due_on: day(2) }, payment: n === -4 ? { kind: 'full', method: 'transfer' } : null });
  for (const x of [...SCREENS, `/students/${id}`, `/students/${id}?tab=payments`, `/students/${id}?tab=homework`, `/students/${id}?tab=progress`]) { await p.goto(url + x); await p.locator('h1').first().waitFor(); await p.waitForLoadState('networkidle'); await u.fits(`full ${x}`); }
  await u.close('narrow');
}

/** A phone: bottom bar, menus, the back button, swiping a dialog away, reminders. */
export async function phone(b, url) {
  const u = await User.open(b, url, { name: 'phone', phone: true }), { p } = u;
  await u.signUp('שיר', 'phone@example.com');
  await p.goto(url);
  await p.getByRole('button', { name: 'הוספה', exact: true }).last().click();
  await u.sheet('מה להוסיף?');
  await u.press(/פתיחת תיק חדש/);
  await u.fill('שם מלא', 'אלכסנדרה בן-אברהם ויסוצקי הכהן');
  await u.press('הוספת התלמיד');
  await p.waitForURL(/students\/[0-9a-f-]{36}/); await u.noSheet();
  const id = p.url().split('/').pop();
  // In half an hour: the default reminder should appear in the bell.
  const l = await u.send('POST', '/api/lessons', { student_id: id, date: day(), start_min: new Date(Date.now()).getUTCMinutes() + 12 * 60 + 20, duration: 60, price: 15000 });

  // The back button closes dialogs one by one and stays on the screen.
  await p.goto(url);
  await p.locator('.line').first().click();
  await u.sheet(/אלכסנדרה/);
  await u.press('עריכה והזזה');
  await u.sheet('עריכה והזזה');
  await p.goBack(); await u.sheet(/אלכסנדרה/);
  await p.goBack(); await u.noSheet();
  assert.equal(u.path(), '/');

  // Dragging the handle down closes a dialog.
  await p.locator('.line').first().click();
  await u.sheet(/אלכסנדרה/);
  await p.waitForTimeout(400);
  const g = await u.top().locator('.grab').boundingBox();
  await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down();
  await p.mouse.move(g.x + g.width / 2, g.y + 200, { steps: 6 }); await p.mouse.up();
  await u.noSheet();

  // Unsaved text survives an accidental close.
  assert.equal(await u.main().getByRole('button', { name: 'סיום שיעור ותיעוד' }).count(), 0, 'nothing to finish before the lesson begins');
  await p.locator('.line').first().click();
  await u.press('סיום שיעור ותיעוד');
  await u.fill('מה למדנו היום?', 'טיוטה');
  await u.press('סגירה');
  await u.sheet(/אלכסנדרה/);
  await u.press('סיום שיעור ותיעוד');
  await u.sheet('סיום שיעור ותיעוד');
  assert.equal(await u.top().getByLabel('מה למדנו היום?').inputValue(), 'טיוטה');
  await p.keyboard.press('Escape'); await u.sheet(/אלכסנדרה/); await p.keyboard.press('Escape'); await u.noSheet();

  // The reminder arrives by itself; pressing it opens the lesson.
  for (let i = 0; i < 40 && !(await u.get('/api/notifications')).length; i++) await p.waitForTimeout(500);
  await u.reload();
  await p.getByRole('button', { name: /תזכורות, 1/ }).last().click();
  await u.sheet('תזכורות');
  await u.top().locator('.results button').first().click();
  await u.sheet(/אלכסנדרה/);
  await p.goto(`${url}/?lesson=${l.id}`);
  await u.sheet(/אלכסנדרה/);
  await p.goto(`${url}/students`);

  await p.getByRole('button', { name: 'עוד', exact: true }).click();
  await u.press(/מצב כהה/);
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark');
  await u.press('דוחות');
  await p.waitForURL(/reports/); await u.noSheet();
  await u.close('phone');
}
