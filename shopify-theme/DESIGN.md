# Door 24 — design contract

## Brand overview
Door 24 sells mystery advent calendars: boxes with 24 sealed doors, each hiding a
collectible figure, squishy or mini plush themed around movies, TV shows and online
trends. Buyers are collectors, teens, parents shopping for gifts and unboxing creators.
The store should feel like tearing open the first door: a jolt of suspense, color and fun.

## Design thesis
The store is the calendar: every surface is a door waiting to be opened.

## Colors
| Name | Value | Token | Role |
| --- | --- | --- | --- |
| Sugar | `#FCFAFF` | `--color-bg` / `--surface` | Page background |
| Ink | `#160F29` | `--color-ink` / `--on-surface` | Text, outlines, dark bands, primary buttons |
| Cherry | `#FF3D6E` | `--color-cherry` | Door/tile tone, sale badge, button hover |
| Blue raspberry | `#3B5BFF` | `--color-razz` | Door/tile tone |
| Sour apple | `#C5F23A` | `--color-apple` | Accent punctuation: CTAs on dark, wordmark, count pills |
| Mango | `#FFB21F` | `--color-mango` | Door/tile tone, low-stock dot |

Rules: candy colors are tiles, never body text on light backgrounds. Text on a candy
tile uses `--on-tone`, which the theme computes (ink or white) from each color's
brightness so contrast holds when a merchant changes a color. Muted text is ink mixed
70% with the background (≥ 4.5:1).

## Typography
| Role | Family | Weight | Size | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Display / headings | Bricolage Grotesque (`bricolage_grotesque_n8`), fallback sans-serif | 800 | `.display` 44–104px, `.h1` 36–68px, `.h2` 30–52px, `.h3` 21–28px | 0.92–1.02 | −0.025 to −0.045em |
| Door numbers & countdown digits | Bricolage Grotesque | 800 | container-relative (40cqmin) | 0.85 | −0.05em, tabular |
| Body & UI | Rubik (`rubik_n4`), fallback sans-serif | 400 / 500 / 700 | 16px base | 1.55 | 0 |
| Labels | Rubik | 500–700 | 12px, uppercase | — | 0.12em |

Sentence case everywhere; uppercase only for small labels. Emphasis via weight or color
(`<em>` inside the hero headline renders in sour apple, not italic).

## Spacing and composition
- Page max width: setting `page_width` (default 1440px) + fluid gutter 16–40px. The hero
  grid may grow to 1600px.
- Section rhythm: `--section-space` 56–112px; tight sections use half.
- Radius: setting `corner_radius` (default 18px); small elements use 70% of it; pills 999px.
- Shadows: only `--shadow-pop` on floating menus/modals. Depth on doors comes from the
  perforation line, the finger notch and inset shading.
- Advent grid: 4 columns (mobile), 8 (tablet/small desktop), 10 (≥1400px); square cells
  sized from the container width; headline tile spans 4×3 / 8×2 / 4×2. Default 24 doors =
  20 standard + 2 wide + 2 big, which fills every breakpoint with no gaps.

## Components
- **Primary button**: ink pill, white text, 52px tall, hover → cherry with ink text,
  press scale 0.97. `.btn--on-dark` = sour apple fill on ink. `.btn--secondary` = outline.
- **Door**: candy flap with dashed perforation inset, finger notch on the opening edge, big
  number top-left. Opens on a left hinge (rotateY −104°) to reveal a tinted inside with the
  figure image or a "?" and an ink caption pill. Today's door (Dec 1–24) gets an ink ring
  and a "Today" chip.
- **Product card**: square tile tinted from the cycling candy tone (24% mix); white photo
  backgrounds blend via multiply; bold body-font title; price; full-width quick add.
- **Collection card**: solid candy tile, image blended, title + arrow.
- **Header**: translucent sugar bar with 2px ink bottom rule, logo left, nav centered,
  icons right; sticky by default.
- **Footer**: ink band, apple giant wordmark of the store name, link columns, signup.
- **Cart drawer**: right-side dialog, free-shipping progress bar in apple tint, line items
  on mango tiles, "Add one more box" upsell panel, sunken footer with subtotal.
- **Inputs**: 2px ink-58% border, radius-sm, razz focus ring.
- **Countdown**: four door-style tiles (cherry, mango, apple, razz) with huge digits.

## Dos and don'ts
- Do lead with the advent grid; it is the brand's signature.
- Do keep doors as the only perforated/notched element so the motif stays special.
- Do use real product photos on white or transparent backgrounds so blending works.
- Don't put candy colors behind small body text unless `--on-tone` is used.
- Don't add gradients, floating blobs, confetti or decorative stickers.
- Don't use italics for emphasis or ALL CAPS headings.
- Don't hardcode copy, images or products: everything is a section or block setting.

## Motion philosophy
Physical and snappy. Doors swing on a hinge with `--ease-drawer` (520ms), hover peeks the
door open 16°, presses compress (0.93–0.97). Drawers slide in 320ms and out 200ms.
Product grids get one short stagger on load. Every animation is removed under
`prefers-reduced-motion`; doors then simply swap to their open state.
