# פרומפטים לתמונות של ה-Mood room

7 תמונות: אחת לכל מצב תאורה, ועוד אחת לחלק של לפני/אחרי.

**הכלל הכי חשוב:** כל התמונות צריכות להראות **אותו חדר בדיוק, מאותה זווית**. רק האור משתנה. ככה, כשלוחצים על מצב, נראה שהאור בחדר מתחלף ולא שעוברים לחדר אחר.

## איך יוצרים את התמונות
1. **צור קודם את התמונה הבסיסית (Lights off)** עם הפרומפט המלא שלמטה.
2. **את כל השאר עשה כעריכה של אותה תמונה:** מעלים את התמונה הבסיסית לכלי שיודע לערוך תמונות, למשל ChatGPT, Gemini או Adobe Firefly, ונותנים את **פרומפט העריכה**. כך החדר נשאר זהה.
3. **גודל:** יחס 16:10, לפחות 2400×1500. אם יש אפשרות, כתוב בכלי `16:10` או `--ar 16:10`.
4. **חשוב לטלפון:** בטלפון רואים רק את האמצע של התמונה, אז המיטה והאור צריכים להיות במרכז.
5. **שמות קבצים:** `mood-1-sunset.jpg`, `mood-2-aurora.jpg` וכן הלאה, כדי שיהיה קל למצוא אותם.

## 1. התמונה הבסיסית (Lights off): פרומפט מלא

```
Photorealistic interior photograph of a cozy modern bedroom at night, wide shot from the doorway at eye level, 24mm lens. A low platform bed with soft grey linen bedding and two pillows, centered against the back wall. A small light-wood desk with a computer monitor on the left. A window with white blinds on the left wall. A tall potted plant in the right corner. Plain matte walls, wooden floor, minimal decor. The room is almost dark: only faint cool blue moonlight comes through the window blinds, everything else in deep shadow. No people, no text, no logos, no watermark. Cinematic, high detail, realistic light falloff, 16:10.
```

## פרומפט עריכה (לכל שאר התמונות)
מעלים את התמונה הבסיסית, ומדביקים את התבנית הזו. במקום `[LIGHTING]` שמים את השורה של המצב:

```
Keep this exact bedroom unchanged: same camera angle, framing, furniture, colors and layout. Change only the lighting: [LIGHTING]. Photorealistic, no people, no text.
```

| # | מצב | מה שמים במקום `[LIGHTING]` |
|---|---|---|
| 2 | Sunset | `a sunset projection lamp on the floor casts a large glowing circle of golden orange and pink light on the wall above the bed, warm golden-hour glow spills over the bedding and floor, the corners stay in soft shadow` |
| 3 | Aurora | `an aurora projector fills the ceiling and upper walls with slowly flowing waves of green, teal and blue northern lights, soft cool green-blue light falls on the bed` |
| 4 | Galaxy | `a galaxy star projector covers the ceiling and walls with hundreds of tiny white stars and soft purple and blue nebula clouds, the room is bathed in deep violet light` |
| 5 | Moonlight | `a glowing moon lamp on the desk is the only light: a soft warm white-yellow glow pools on the desk, the wall behind it and the edge of the bed, the rest of the room is calm and dim` |
| 6 | Neon | `RGB LED strip lights glow magenta under the bed frame and cyan behind the monitor, colorful reflections on the wooden floor, modern gaming room atmosphere` |
| 7 | לפני (Before) | `a single bright white ceiling lamp lights the whole room evenly: flat, harsh, slightly cold light with almost no shadows, an ordinary plain room` |

**אם הכלי שלך לא יודע לערוך תמונה:** השתמש בפרומפט המלא של תמונה 1, והחלף רק את המשפט על האור (מ-`The room is almost dark` עד `deep shadow`) בשורה מהטבלה. החדר יצא קצת שונה בכל תמונה, אבל זה עדיין יעבוד.

## איפה מעלים את התמונות
1. Shopify ← **Online Store ← Themes ← Customize**.
2. **דף הבית ← Mood room:**
   1. לוחצים על כל מצב בתפריט בצד (Sunset, Aurora…).
   2. **Photo ← Select image ← Upload**, ובוחרים את התמונה המתאימה.
   3. ל-**Lights off** בוחרים את תמונה 1. כשיש לה תמונה, החדר "נדלק" מחושך כשמגיעים אליו.
3. **Before / after:**
   - **Before photo:** תמונה 7.
   - **After photo:** תמונה 2 (Sunset).
4. **דף מוצר:** למעלה בעורך מחליפים מ-Home page ל-**Products ← Default product**. בחלק **See it in a room** בוחרים את אותן תמונות. הן כבר בספרייה, לא צריך להעלות שוב.
5. לוחצים **Save**.

## שקיפות
- **באתר:** על התמונות בחדר מופיעה אוטומטית התווית **AI-generated images**. אפשר לשנות את הנוסח ב-Mood room ← Label on your photos.
- **בטיקטוק:** בסרטונים שעשויים מהתמונות האלה, הפעל את התווית **AI-generated content**.

## סטטוס: התמונות כבר באתר (3 בדצמבר 2026)
- 7 התמונות הועלו לחנות (Content ← Files), עם טקסט חלופי (alt) שאומר שהן נוצרו ב-AI.
- **דף הבית ← Mood room:** כל מצב מחובר לתמונה שלו, וגם **דף מוצר ← See it in a room**.
- **Before / after:** תמונה 7 (מנורת תקרה) מול Sunset.
- גם ב-Before / after מופיעה עכשיו התווית **AI-generated images** (אפשר לשנות אותה ב-Label on your photos).
- עותק של התמונות שמור בתיקייה `brand/mood-room/`.
