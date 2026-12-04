# Design DNA: reference (WhatsApp video, app promo by a third-party creator)

Reference only: style, timing and structure may be reused. Its footage, UI, logo, music, handle and
photos (runner, headphones) may not appear in the Ledopia video.

## Format
- 848x478 (WhatsApp-compressed 16:9), 30 fps, 21.18 s. Ledopia version: 1080x1920 (9:16), 30 fps.
- 12 transitions, 34 cuts/min, shot length median 1.33 s, mean 1.62 s. Never a dead hold: every shot drifts.

## Structure (function by time)
| t (s) | function | what happens |
|---|---|---|
| 0.00-1.80 | hook = the viewer's problem as a question | "Looking for sfx?" types in word by word on a white sky with soft blue cloud blobs; file icons float in and orbit |
| 1.80-3.00 | answer | question letters scatter up-left with motion blur, "Look no further" rises letter by letter; phone card rises from below with blue pixel-square particles, product cut-outs pop out of it |
| 3.00-3.95 | brand reveal | "Meet <brand>" + mascot icon, underline draws |
| 3.95-6.65 | demo 1 = do the thing | dark prompt card, text types itself, cursor labeled "You" moves, whip pan (100 px/f, heavy blur) re-frames, cursor clicks send |
| 6.65-7.10 | big transition | card crumples like paper, flash, lands as a blurred app window |
| 7.10-9.20 | demo 2 = the product at work | app window on a blue-sky photo with a dock; slow push in; window slides up |
| 9.20-10.90 | status | dark stage with cyan light streaks: "Agent working and adding to timeline..." + emoji pops |
| 10.90-13.15 | result + benefits | timeline fills with colored clips (punch zoom 1.10x, then push), words "Quick / Easy / Quality" stagger in on the right |
| 13.15-15.25 | call to action | white flash with halftone dots, dark CTA card "Create an account / Sign-up", cursor taps the button |
| 15.25-16.40 | logo morph | the CTA card shrinks and morphs into the app icon (squircle, motion blur), cursor drifts away |
| 16.40-17.15 | creator | avatar on white |
| 17.15-21.18 | end card | grey card, Instagram glyph animates white -> gradient -> white, handle fades in below; music tails out |

## Palette
- World A (light): white #FFFFFF + soft sky-blue blobs (~#A9D8F5, heavy blur). World B: blue-sky photo.
- Cards: near-black #0E0E10 with white text; accent blue #1E8BFF (button, cursor, pixel particles).
- World C (dark stage): #0B0D12 with cyan/teal light streaks (~#1FB6FF). End card grey #3A3A3A.

## Type
- Clean sans in the SF Pro / Inter family, medium weight, small sizes (UI scale). No serif.
- 1-3 words per beat, centered or upper third. Entries: per-letter rise with blur + stagger; exits: letters scatter
  upward with motion blur. Benefit words stagger 2-4 f with depth (one blurred, two sharp).

## Transitions (library matches from ref_analyze)
1. 0.63 blur-dissolve type swap · 2. 1.80 zoom-through into the phone card (`frame-tunnel-accelerating`, d=0.09)
3. 3.97 blur-dissolve to card · 4. 5.13 whip re-frame (`whip-out-fly-in-swap`) · 5. 6.70 paper crumple + light burst
6. 7.10 land on window · 7. 9.17 window slides up (swipe, ease-in-out) to dark stage · 8. 10.90 punch zoom (`th-punch-creep`)
9. 11.83 push left with blur · 10. 13.17 white flash with halftone dots (`light-burst-arrival`) · 11. 15.27 card -> icon morph
12. 17.17 hard cut to end card.

## Camera
- Constant micro-motion: slow drift + 0.5-5 deg rotation on every shot; ease-out settles after each move.
- Fast re-frames are whips with strong motion blur; pushes are slow; zoom punches 1.07-1.12x.

## Graphics vocabulary
Floating file icons, phone mockup, product cut-outs, prompt card + cursor with a "You" label, desktop window + dock,
timeline clips, emoji pops, CTA card, app icon, avatar, social end card. Blue pixel-square particles and halftone dots.

## Sound
- Music bed ~120 BPM, -13.3 LUFS integrated, tails out over the end card (last 3 s).
- SFX on whips and clicks; 25 % of cuts sit within 150 ms of a music onset (cuts are not strictly on the beat).
- Speech: not confirmed. The local transcriber could not download its model (network blocked); a rhythm
  check was inconclusive. The Ledopia video has no voice-over anyway (user's choice).

## Not rebuildable 1:1 / not allowed
- Their app UI, mascot, Instagram logo and handle, the runner and headphone photos, the music.
- Planned approximation: same mechanics (question -> answer -> demo -> result -> CTA -> logo morph -> end card)
  with Ledopia's own worlds: dark room, light moods, the real Ledopia site UI, the Ledopia logo.
