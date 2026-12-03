# Ledopia — design contract (v4, immersive)

## Thesis
Light, composed in the dark. Every page is a dark room, and the interface behaves like
light: it glows, brightens, warms and moves slowly. Product photography is staged
consistently, and the brand carries the atmosphere so mixed supplier photos still feel
like one collection.

## Foundations
| Token | Value | Use |
| --- | --- | --- |
| Background | `#060608` | Every page (deep black) |
| Panel | `#0E0E12` | Cards, stages, notes |
| Ink | `#F3EFE8` (warm white) | Text, primary button |
| Accent (amber) | `#F5A524` | Logo ring, italic accents, status dots, progress line |
| Mood colors | sunset `#FF7A3D`, aurora `#34E0B0`, galaxy `#8B6CFF`, moon `#F4D58D`, neon `#FF3FA4` | Ambient light, card stage light, room moods |

- **Type:**
  - **Display:** Instrument Serif 400 and italic (self-hosted, OFL). Mega 3.3–12rem, XL 2.6–6.5rem, L 2–3.9rem.
  - **UI and body:** Host Grotesk.
  - **Labels:** 0.72rem uppercase, 0.2em tracking, with a leading rule.
  - Italic serif words carry the emotion (*the mood*, *every*, *Different night*).
- **Shape:** cards and stages 18px radius; buttons and chips are pills; hairline borders at 10% / 22% ink.
- **Texture:** one static film-grain layer over everything (5% opacity).

## Light system
- **Ambient light** (`.lx-ambient`): two huge soft radial glows fixed behind the page. Their colors (`--amb-a`, `--amb-b`, registered with `@property`) cross-fade to the mood of the section in view (`data-ambient`).
- **Cursor light** (`.lx-cursor`): a soft glow follows the mouse on fine pointers only.
- **Card stage light:** each product card is lit from below in its mood color, and on hover a highlight follows the pointer.
- **Product ambilight:** a blurred copy of the product photo glows behind the gallery.

## Sections
| Section | What it does |
| --- | --- |
| `cinema-hero` | Full-screen hero: optional photo, breathing light bloom, swaying light beam and drifting motes at the lamp position; two-line headline (second line italic, glowing gradient); scroll cue |
| `marquee` | Slow ribbon of large words, alternating filled and outlined |
| `mood-room` | Illustrated bedroom (`snippets/room-scene`) with radio buttons for Sunset, Aurora, Galaxy, Moonlight, Neon and Lights off. It starts dark and switches on when seen. On product pages it opens in the product's mood |
| `scroll-story` | Large paragraph whose words light up with scroll progress, plus three light tiles drifting at different speeds |
| `product-showcase` | Editorial grid with an art-directed "Shop by mood" feature tile (or a feature product) and a staggered rhythm |
| `before-after` | Draggable / keyboard comparison: ceiling light vs a Ledopia mood (illustrated or your own photos) |
| `prelaunch-notice`, `faq` | Restyled: large serif headings, numbered editorial rows |

The room scene is SVG plus CSS light layers. Each mood sets two light washes (color,
position and size as registered custom properties that transition) and switches on one
effect layer. Light positions use the 1600×1000 drawing, so phones crop the stage without
moving the light.

## Product names
`snippets/display-name` returns the clean name, label and mood. It checks, in order:
1. product metafield `custom.display_name`;
2. Theme settings → Product names (`phrase = Name | Label | mood`);
3. the start of the supplier title.

Cards and product pages show the clean name; the full supplier title stays visible
under the product heading.

## Navigation and transitions
- **Header:** transparent over the home hero, blurred black after scrolling. It shows the logo, a pre-launch status pill, up to five inline links, search and a "Menu" pill.
- **Menu:** full-screen dialog with numbered serif links that rise in a stagger, a glow that changes color per hovered link, and an automatic "Mood room" link.
- **Page transitions:** cross-document View Transitions. The old page dims and shrinks slightly; the new page rises in from a soft flash.

## Motion rules
- Only transform, opacity, filter, clip-path and registered custom properties are animated.
- Loops (bloom, beam, motes, marquee, aurora, stars, neon, moon) pause when off screen (`.is-paused`).
- Under `prefers-reduced-motion`, everything is static and fully visible: the room shows its mood immediately and story words are fully lit.
- Without JavaScript, all content is visible and the room shows its first mood.

## Preserved behaviour
These all work exactly as in the previous theme:
- pre-launch mode, "Coming soon" and "I'm interested" (now also as hearts on cards);
- AI labels and analytics, with new events `mood_select`, `compare_slide` and card `interest`;
- the smart 404 page, the TikTok links page, filters, search and the cart / checkout code for live mode.
