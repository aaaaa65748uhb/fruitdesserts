# Afterglow — design contract

## Brand overview
A dropshipping store for room lighting: galaxy and aurora projectors, sunset and moon
lamps, LED strips and fairy lights, with seasonal holiday collections. Buyers are teens and
young adults decorating bedrooms, gaming setups and dorms, plus gift shoppers. The store
should feel like switching the lights off and the room coming alive: calm, dark, glowing.

## Design thesis
The page is a dark room; the products are the only light in it.

## Colors
| Name | Value | Token | Role |
| --- | --- | --- | --- |
| Night | `#08070E` | `--color-bg` / `--surface` | Page background |
| Text | `#F3F0FA` | `--color-ink` / `--on-surface` | Body text, outlines on hover, light pills |
| Panel | `#15121F` | `--color-panel` / `--on-panel` | Footer, drawers, cards, raised surfaces |
| Glow 1 pink | `#FF3DCB` | `--color-cherry` | Sale badges, button hover, accents |
| Glow 2 violet | `#7445FF` | `--color-razz` | Atmosphere washes, newsletter band |
| Glow 3 cyan | `#2DE2FF` | `--color-apple` | Primary buttons, wordmark, focus accents |
| Glow 4 sunset | `#FF8A3D` | `--color-mango` | Tile tone, low-stock dot |
| Rule | Text at 16% over Night | `--rule` | Hairline borders and dividers |

Glow colors are light sources, used as fills for small elements and as blurred halos and
shadows behind products. Text on any glow fill uses its computed `--on-*` color (dark or light
by brightness). `theme-styles.liquid` picks whichever of background/text is darker as the
"dark" contrast color, so the system also works if a merchant switches to a light page.

## Typography
| Role | Family | Weight | Size | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Display / headings | Bricolage Grotesque (`bricolage_grotesque_n8`), fallback sans-serif | 800 | `.display` 44–104px, `.h1` 36–68px, `.h2` 30–52px | 0.92–1.02 | −0.025 to −0.045em |
| Body & UI | Rubik (`rubik_n4`), fallback sans-serif | 400 / 500 / 700 | 16px base | 1.55 | 0 |
| Labels | Rubik | 500–700 | 12px uppercase | — | 0.12em |

Emphasis inside hero headings (`<em>`) is not italic: it lights up in the current vibe color
with a soft text glow.

## Spacing and composition
- Page max width from the `page_width` setting (1440px) plus a 16–40px fluid gutter.
- Section rhythm `--section-space` 56–112px.
- Radius from `corner_radius` (20px); pills 999px.
- Depth comes from light, not shadows: colored blurred halos (`--tone`/`--vibe` mixed with
  transparency) under products; neutral black drop shadows only for floating menus.
- Hairline `1px var(--rule)` borders everywhere; no heavy outlines.
- Atmosphere: two very faint radial washes (violet top right, pink top left) on the page.

## Components
- **Glow hero**: dark stage, huge headline, product photo (or a CSS-drawn orb lamp) on a
  blurred halo with a floor reflection. "Pick a vibe" chips (aria-pressed buttons) change
  `--vibe`, which animates the halo, headline glow and CTA glow like an LED remote.
- **Primary button**: cyan pill, dark text; hover turns pink with a matching glow shadow;
  press scales to 0.97. **Secondary**: outline in text color; hover fills light.
- **Product card**: panel tile tinted 14% with its glow tone, photo full-bleed (cover), hover
  adds a tone-colored edge and glow beneath. Quick add full width.
- **Collection card**: panel tile, photo cover over a tone-colored radial glow, title with
  arrow in the tone color; hover lifts 4px and glows.
- **Header**: translucent Night with blur, hairline bottom rule, sticky.
- **Footer**: Panel color, giant cyan wordmark with glow, link columns and signup.
- **Cart drawer**: Night body, Panel footer, free-shipping bar with cyan→pink glowing fill,
  upsells on a Panel card.
- **Inputs**: transparent on Night, mid-gray border, violet focus ring.

## Dos and don'ts
- Do let product photos be the brightest thing on the page; prefer lifestyle shots taken in
  dark rooms.
- Do keep glows soft and tied to a product or an action, never decorative confetti.
- Don't place glow colors behind small body text unless the computed `--on-*` color is used.
- Don't use pure white backgrounds or multiply blending on dark surfaces.
- Don't animate glows on a loop; light changes only when the shopper acts.

## Motion philosophy
Lights fade, they don't jump. Vibe changes cross-fade the glow color over 700ms on
`--ease-drawer` (via a registered `--vibe` custom property). Buttons and chips compress on
press; drawers slide in at 320ms and out at 200ms. Everything is disabled under
`prefers-reduced-motion`.
