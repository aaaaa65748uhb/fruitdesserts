# Ledopia — 20 s motion-graphics ad: spec (engine-independent)

Format: 1080×1920, **60 fps**, 20.00 s (1200 frames). Pre-launch: no prices, no "buy", no sale, no scarcity.
AI-made room imagery always carries an "AI-generated" label while on screen.

## 1. What the reference teaches (measured)

Source: `edit/ref/` (ref_analyze + HyperFrames `measure cuts` / `measure events --map`, every frame around each seam).

| | Reference | What we take |
|---|---|---|
| Length / rate | 21.2 s, 30 fps | 20 s at 60 fps |
| Cuts | 12 hard cuts (frames 19, 119, 121, 154, 204, 213, 274, 325, 355, 395, 447, 515) + 4 non-cuts: fast moves at 5.20 / 7.70 / 15.27 s, a flash at 6.67 s | ~11 seams, never a plain crossfade |
| Shot length | median 1.33 s, mean 1.62 s | 1.2–2.2 s per beat |
| Sound | 19 strong hits: 0.07 · 2.24–2.74 (pop cluster) · 4.13 · 4.61–4.83 · 5.82 (click) · 6.17 (crumple) · 9.74 · 11.96 · 12.86 · 14.67 (click) · 15.18 (morph) · 17.57 (end) | every visible action gets its own hit |
| Layers per shot | 3–6 at once: background field + 1 hero + 2–6 satellites at different depths/blur + text + watermark | always ≥ 3 depth layers |
| Motion | camera never still; whips 67–100 px/f with heavy blur; settles with 5–15 % overshoot on UI; text rises per letter with blur, exits by scattering | same vocabulary, own shapes |
| Arc | question → answer → "Meet X" → do it (cursor "You") → crumple/flash → product at work → status → result + 3 words → CTA tap → card morphs into icon → end card | same functions, Ledopia's content |

## 2. Idea

**Carrier: one amber light.** The amber "o" of the Ledopia logo is a point of light that travels through every scene and
becomes the next thing: a switch knob → an iris → the sun circle on the wall → a star → the "I'm interested" heart → the "o" in the logo.
Hook: *Your room. After dark.* Payoff: *Light that sets the mood.*

## 3. Look

- Ground `#060608`, panels `#0E0E12`, ink `#F3EFE8`, accent amber `#F5A524`; mood colours: sunset `#FF7A3D`, aurora `#3DF5B0`, galaxy `#8B5CFF`.
- Type: Host Grotesk 500/600 (all UI and kinetic words) + Instrument Serif Italic (one accent word per beat). Files in `videos/ledopia-hyperframes/assets/fonts/`.
- Depth: soft bokeh light orbs (blurred circles) at 3 depths, parallax 0.3 / 0.6 / 1.0.
- No full-screen photos: room imagery always sits **inside** a rounded card or phone screen, tilted in 3D.

## 4. Shots (seconds @ 60 fps; F = frame)

| # | Time | Function | Picture and motion | Sound |
|---|---|---|---|---|
| 1 | 0.00–1.90 | Hook | Frame 0: "Your room." already on screen (Host Grotesk 600, 150 px). Camera dolly-in from 1.15×. A dark room card (lights-off image, 3D tilt rotY −18°, rotX 8°) floats behind the text; 5 dim bokeh orbs drift. At 0.9 s "after dark?" (Instrument Serif Italic, amber) rises per letter, 1 f apart, blur 10→0. | low room tone; soft tick per word |
| 2 | 1.90–3.20 | Problem → answer | The question letters scatter up-left with motion blur (0.25 s, power3.in). A UI toggle switch pill (off, grey) springs in (ζ 0.75). Cursor "You" arcs in from bottom-right, taps the knob at 2.70 s: knob slides right, track floods amber. | swipe; click on 2.70 |
| 3 | 3.20–4.40 | Brand | From the knob an amber iris (circle clip) opens over the frame (0.3 s, expo.out) — inside: logo letters l-e-d-o-p-i-a drop in 2 f apart with 6 % overshoot; the "o" lands last as a glowing orb. "Meet" small above. | deep soft hit on the "o" |
| 4 | 4.40–6.60 | Demo 1: Sunset | Camera whips down (0.2 s, 80 px/f blur) to a 3D phone (rebuilt Ledopia mood-room UI: list Sunset / Aurora / Galaxy / Moonlight / Neon). Behind it the room card (dark). Cursor taps "Sunset" at 5.10: the room card lights up by a radial mask from the sun circle; card + phone parallax; label "Sunset" rises. Floating product card (sunset lamp cut-out, no price) slides in at depth. | whoosh on whip; click 5.10; warm swell |
| 5 | 6.60–8.30 | Demo 2: Aurora | Phone rotates 12° (spring) while cursor taps "Aurora": aurora spills down from the card's top edge (feathered mask). Card tilts the other way; orbs turn green. Product card #2 (aurora projector) swaps in with a flip. | click 6.95; airy shimmer |
| 6 | 8.30–9.60 | Demo 3: Galaxy | Tap "Galaxy": card fills from a star point; 400 star particles (Three.js / canvas) bloom out of the card into the frame. | click 8.55; sparkle |
| 7 | 9.60–10.40 | Big transition | Camera dives through the star field (zoom-through, ease-in, motion blur) — stars stretch into streaks; ground turns from violet to black. | big whoosh peaking at 10.10 |
| 8 | 10.40–13.60 | Result | 3D carousel: 4 floating product cards (sunset lamp, aurora projector, galaxy projector, moon lamp — real store photos, cut out) orbit on a tilted ring (elev. 30°→12°), each lands with a mood word: *Warm. Moving. Deep. Calm.* (different entrance each). Camera slow orbit 4°/s. No prices, no "buy". | pulse per landing (every 2nd), soft ring hum |
| 9 | 13.60–15.80 | CTA (honest) | The front card grows into a dark CTA card: "Pre-launch preview" pill, line "Tell us which light you want.", button "♡ I'm interested". Cursor taps: heart fills amber, ring wave. | click 14.70; soft pop |
| 10 | 15.80–17.00 | Logo morph | The CTA card shrinks and morphs (radius + size) into the Ledopia app icon (squircle, amber o), slight 3D spin settling, cursor drifts away. | swoosh on the morph |
| 11 | 17.00–20.00 | End card | Icon slides up; wordmark builds; "Light that sets the *mood.*"; small: "Pre-launch preview · nothing is for sale yet" · "Room images are AI-generated". Amber glow behind the o. Hold ≥ 2 s, camera drift continues. | logo hit at 17.10; tail |

## 5. Rules for the build

- Continuous motion: no shot frozen > 8 frames except the end-card read; the camera always drifts.
- Every seam carries the move across (same direction and speed on both sides); max 1/3 hard cuts.
- Real motion blur on every move faster than ~15 px/frame (sub-frame accumulation, not CSS blur on photos).
- All text inside the TikTok safe area (x 120–888, y 288–1248; right edge ≤ 780 below y 840).
- SFX from a real library (no synthesized blips), each within ±1 frame of its action; mix −14 LUFS, true peak −1 dBTP.
- Room images labelled "AI-generated" whenever visible.

## 6. Still needed from the owner

- Sound: royalty-free SFX pack (or approval to use a connected SFX library), optional music.
- TikTok handle for the end card.
- Engine choice (EffectCraft is not connected to this account; see chat).
