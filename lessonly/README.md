<div dir="rtl">

# Lessonly – יומן חכם לניהול שיעורים

יומן, תלמידים, תיעוד שיעורים, שיעורי בית, תשלומים, תזכורות ודוחות – במקום אחד, בעברית, במחשב ובטלפון.

המערכת **מתעדת** תשלומים. היא לא גובה כסף ולא מתחברת לבנק, ל־Bit או ל־PayBox.

---

## באייפון: בלי שרת ובלי הרשמה

1. פותחים ב־Safari את הקישור לאפליקציה.
2. לוחצים על כפתור השיתוף (ריבוע עם חץ למעלה). אם הוא לא מופיע, לוחצים קודם על שלוש הנקודות.
3. בוחרים **הוספה למסך הבית**, ואז **הוספה**.
4. פותחים את Lessonly מהסמל שבמסך הבית, כותבים שם ומתחילים.

**חשוב לדעת**
- הפתיחה הראשונה מהסמל צריכה אינטרנט. אחר כך האפליקציה עובדת גם בלי.
- הכול נשמר **רק בטלפון הזה**. מחיקת האפליקציה מוחקת גם את הנתונים, ולכן פעם בשבוע המסך הראשי מציע לשמור קובץ גיבוי.
- מעבר לטלפון אחר: שומרים גיבוי בטלפון הישן, ובמסך הראשון של החדש לוחצים "יש לי קובץ גיבוי".
- התזכורות מחכות בפעמון. כשהאפליקציה סגורה הטלפון לא מקבל התראות.
- צריך iOS 16.4 ומעלה.
- אותו קישור עובד גם באנדרואיד ובמחשב. כל מכשיר שומר יומן נפרד.

---

## שימוש יומיומי

| מה רוצים לעשות | איך |
|---|---|
| לסיים שיעור | הכפתור הצהוב **סיום שיעור ותיעוד** במסך הראשי |
| לקבוע שיעור | כפתור הפלוס, או לחיצה על שעה פנויה ביומן |
| להזיז שיעור | גרירה ביומן במחשב, או "עריכה והזזה" בתוך השיעור |
| לשלוח סיכום | בסיום השיעור, או מתוך השיעור: "שיתוף סיכום" |
| לחפש | הזכוכית המגדלת, או המקש `/` |

**הודעות וואטסאפ** נפתחות מוכנות לשליחה, והשליחה עצמה תמיד בלחיצה שלך. המערכת לא שולחת הודעות לתלמידים לבד.

## גיבוי ואבטחה

- **גיבוי:** הגדרות ← גיבוי וייצוא. כדאי לשמור קובץ פעם בשבוע ב־iCloud, במייל או בוואטסאפ. האפליקציה גם שומרת במכשיר עותק אוטומטי בכל יום שימוש, למקרה של מחיקה בטעות.
- **Excel:** במסך הדוחות או בהגדרות.
- קובץ הגיבוי כולל פרטים אישיים של תלמידים. לא מעלים אותו למקום ציבורי.

---

## למי שרוצה שרת

לא חובה. מתאים למי שרוצה יומן אחד בכמה מכשירים, עם חשבון, סיסמה והתראות.

### על המחשב

1. **להתקין את Node.js** מהאתר [nodejs.org](https://nodejs.org) – הכפתור הגדול עם המילה LTS. פעם אחת בלבד.
2. **להוריד את הקבצים:** [הורדת ZIP](https://github.com/aaaaa65748uhb/fruitdesserts/archive/refs/heads/claude/hopeful-ramanujan-2n17qa.zip), ואז לחלץ אותם לתיקייה קבועה, למשל בתוך "מסמכים".
3. **להיכנס לתיקייה `lessonly`** וללחוץ לחיצה כפולה:
   - ב־Windows: על `start-windows.bat`
   - ב־Mac: על `start-mac.command`. אם מופיעה אזהרה: הגדרות המערכת ← פרטיות ואבטחה ← "פתח בכל זאת".
4. הדפדפן נפתח לבד בכתובת `http://localhost:4600`. נרשמים ומתחילים.

כל עוד עובדים, משאירים את החלון השחור פתוח. סגירתו עוצרת את Lessonly, והנתונים נשארים שמורים.

**חשוב לדעת**
- הנתונים נשמרים בתיקייה `lessonly/data` במחשב הזה. אם מורידים גרסה חדשה, מעתיקים אליה את התיקייה `data`, או משתמשים בגיבוי ושחזור שבהגדרות.
- בדרך הזו אפשר להיכנס רק מהמחשב עצמו. כדי לעבוד גם מהטלפון צריך את הדרך הבאה.

### באינטרנט, יומן אחד לכל המכשירים

צריך שני שירותים: **Neon** שומר את הנתונים, ו־**Render** מפעיל את האפליקציה. לשניהם יש מסלול חינמי.

1. נרשמים ב־[neon.com](https://neon.com), יוצרים פרויקט חדש, לוחצים Connect ומעתיקים את הכתובת שמתחילה ב־`postgresql://`.
   הכתובת הזו היא כמו סיסמה: לא שולחים אותה לאף אחד.
2. לוחצים כאן: **[פריסה ל־Render](https://render.com/deploy?repo=https://github.com/aaaaa65748uhb/fruitdesserts/tree/claude/hopeful-ramanujan-2n17qa)**, ונרשמים.
3. כש־Render מבקש ערך ל־`DATABASE_URL`, מדביקים את הכתובת מ־Neon ומאשרים.
4. אחרי כמה דקות מתקבלת כתובת קבועה שמתחילה ב־`https://`. פותחים אותה **מיד** ונרשמים: רק מי שנרשם ראשון מקבל חשבון, ואחר כך ההרשמה נסגרת.
5. בטלפון: פותחים את הכתובת, ובתפריט הדפדפן בוחרים "הוספה למסך הבית".

**מגבלות המסלול החינמי**
- אחרי כ־15 דקות בלי שימוש Render מרדים את האפליקציה. הכניסה הבאה לוקחת בערך דקה.
- **בזמן שהיא רדומה לא נשלחות התראות לטלפון.** הן יופיעו בפעמון בכניסה הבאה. כדי לקבל אותן בזמן צריך את המסלול בתשלום של Render.
- התנאים והמחירים של השירותים משתנים, ולכן כדאי לבדוק אותם בהרשמה.

**קוד השחזור** שמופיע בהרשמה הוא הדרך היחידה להיכנס אם שוכחים את הסיסמה. שומרים אותו במקום בטוח. **התראות** מפעילים בהגדרות, בכל מכשיר בנפרד.

---

## למי שמפתח

Node ‏22.18 ומעלה, TypeScript, ‏Fastify, ‏React ו־Postgres. ללא `DATABASE_URL` נעשה שימוש ב־Postgres מוטמע (PGlite).

</div>

```
npm install
npm run dev          # server + live reload, http://localhost:5173
npm run typecheck
npm test             # server tests (TEST_DATABASE_URL=... runs them on a Postgres server)
npm run build && npm run test:e2e   # browser tests; needs Playwright installed
npm run build:phone && npm run test:phone   # the phone edition, written to app/
npm run engine       # after upgrading PGlite: refreshes engine/
npm start            # production
```

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | Postgres address. Required in the cloud. |
| `DATA_DIR` | Folder of the embedded database. Default `data`. |
| `PORT`, `HOST` | Default `4600`, and this computer only. |
| `SIGNUP=closed` | Only the first person can create an account. |
| `PUBLIC_URL` | The site's address, given to push services as the contact. On Render it is known without setting it. |
| `PROXIES` | Number of proxies in front of the server. Default 1 in the cloud, 0 otherwise. |

| Folder | What is in it |
|---|---|
| `shared/` | Dates, types and texts used on both sides |
| `server/` | API, database, reminders, backup, Excel |
| `web/` | The interface |
| `web/src/phone/` | The phone edition: the same routes running on a database inside the page |
| `engine/` | That database, compressed |
| `app/` | The built phone edition. Static files, ready for any web host |
| `tests/` | Server tests, and browser tests that click through every screen |
