# Afterglow — design contract

## Brand overview
A Shopify store for room lighting: projectors, moon and sunset lamps, LED strips and string
lights. Buyers are young adults and parents decorating bedrooms, gaming setups and living
rooms, plus gift shoppers in Israel (prices in ILS). The store should feel calm, credible and
premium, like a specialist lighting retailer, so shoppers trust it enough to check out.

## Design thesis
A quiet, dark gallery that lets real product photography do the glowing.

Direction follows the ui-ux-pro-max guidance for home decor / e-commerce: Minimalism and
Swiss style, neutral palette with one restrained accent, professional clean hierarchy,
subtle 200ms hover feedback, and no excessive decoration or neon effects in dark mode.

## Colors
| Name | Value | Token | Role |
| --- | --- | --- | --- |
| Charcoal | `#0F0F11` | `--color-bg` / `--surface` | Page background |
| Text | `#F4F4F5` | `--color-ink` / `--on-surface` | Body text, primary button fill |
| Panel | `#18181B` | `--color-panel` | Cards, footer, drawers, banners |
| Secondary surface | `#232328` | `--color-razz` | Image wells, count pills |
| Accent (amber) | `#F5A524` | `--accent` (`--color-apple`) | Icons in benefit rows, progress bar, cart count, focus rings |
| Sale | `#F26B6B` | `--sale` (`--color-cherry`) | Sale price text, sale badge |
| Success | `#3FB950` | `--success` | In-stock dot, success messages |
| Rule | Text at 12% / 28% over Charcoal | `--rule` / `--rule-strong` | Hairline borders, hover borders |

Muted text is Text at 70% over Charcoal (~8:1). All text pairs meet 4.5:1. The accent is
used for small marks only, never large fills.

## Typography
| Role | Family | Weight | Size | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Headings | Host Grotesk (`host_grotesk_n6`), fallback sans-serif | 600 | display 40–76px, h1 32–52px, h2 26–38px, h3 20–24px | 1.02–1.1 | −0.03 to −0.01em |
| Body & UI | Host Grotesk (`host_grotesk_n4`) | 400 / 500 / 700 | 16px base, 15px buttons | 1.55 | 0 |
| Footer column labels | Host Grotesk | 500 | 13px uppercase | — | 0.08em |

One family, weight-driven hierarchy. Sentence case everywhere.

## Spacing and composition
- Page width from the `page_width` setting (1440px) plus a 16–40px fluid gutter.
- Section rhythm `--section-space` 56–112px.
- Radius: cards 10px (`corner_radius`), buttons/inputs/pills max 8px (`--radius-btn`), badges 4px.
- Depth through hairline borders and photography. No glows, gradients or colored shadows,
  except the legibility gradient over the hero photo.

## Components
- **Image hero**: full-width lifestyle photo with focal point, black gradient for legibility,
  headline + text + primary/secondary buttons bottom-left.
- **Store benefits**: four icon + title + text items (amber line icons) under the hero.
- **Primary button**: Text-colored fill, Charcoal label, 48px, 8px radius, hover to white,
  press scale 0.98. **Secondary**: transparent with `--rule-strong` border, hover to text color.
- **Product card**: Panel tile with hairline border, photo cover, 2-line title, price,
  outline quick-add. Hover strengthens the border and scales the photo 1.03 over 400ms.
- **Collection card**: photo on Panel with title and arrow below; same hover as product cards.
- **Product page**: gallery on Panel, title, price, stock dot, pills (8px radius), full-width add
  to cart, Shop Pay, three trust lines (shipping, tracking, checkout), accordions.
- **Cart drawer**: Charcoal body, Panel footer, thin amber free-shipping bar, upsells on Panel.
- **Footer**: Panel, uppercase column labels, newsletter, payment icons; giant wordmark off.

## Dos and don'ts
- Do use clean lifestyle photos as each product's first image; keep diagrams and spec
  sheets for later gallery positions.
- Do keep copy plain and factual ("Free shipping over ₪199", "Tracked delivery").
- Don't add neon text glows, gradient backgrounds, pill-shaped everything or decorative shapes.
- Don't use the accent for large areas or body text.
- Don't write slogans or claims the store can't back up.

## Logo
- **Wordmark:** lowercase "ledopia" drawn as geometric monoline strokes (`snippets/ledopia-logo.liquid`).
  The letters use the current text color. The "o" is an amber ring (`--accent`): the light in "-opia".
- **Icon:** an amber ring with a center dot on a charcoal rounded square (`assets/ledopia-icon.svg`).
  Used as the favicon when Theme settings → Favicon is empty.
- **Source files:** `/brand` holds SVG and PNG exports for light and dark backgrounds, the icon at
  512/1024px, and a brand sheet.
- **Header:** Header → Logo style → "Ledopia logo (built in)" (default), "Uploaded image" or
  "Store name as text".

## Motion philosophy
Calm, purposeful, and on-brand: light switching on. Theme settings → Animations turns each
effect on or off. Everything is skipped under `prefers-reduced-motion` and in the theme editor.
Only transform, opacity, filter and clip-path are animated.

| Effect | Where | Timing |
| --- | --- | --- |
| Logo ring draws itself | Header, first page of each visit | 1.4s, `--ease-out` |
| Hero "lights on" | Hero photo brightens from dark and settles from 1.08 scale | 2.2s |
| Headline word rise | Hero heading, word by word | 1s, 70ms per word |
| Hero text and buttons | Fade up after the headline | 0.6s / 0.75s delay |
| Hero parallax | Photo drifts 16% slower than the page (scroll-linked, Chrome/Edge/Safari 26+) | scroll |
| Scroll reveal | `[data-reveal]`: fade up 28px. `fade` and `clip` variants | 0.8s, batches staggered 90ms (max 8) |
| Photos switch on | Card, collection, article and media photos brighten as they reveal | 1.5s |
| Icon draw | Benefit icons trace their outline when revealed | 1.1s |
| Header on scroll | Slides away scrolling down, returns scrolling up or on focus | 380ms |
| Scroll progress | 2px amber line fills with page scroll (scroll-linked) | scroll |
| Page transitions | Cross-document View Transitions; header stays, page fades | 200ms out / 420ms in |
| Cart bump | Cart count pops after add to cart | 520ms |
| Accordions | Smooth height on open (`interpolate-size`) | 380ms |

Content is never hidden by default. Elements on screen at load play their entrance from CSS.
`theme.js` hides only elements that start below the fold (`.reveal-pending`) and replays them
as they scroll in (`.reveal-in`). If the script fails, everything is simply visible. Hovers stay
150–200ms and drawers 320ms in / 200ms out on `--ease-drawer`.

## Pre-launch mode
Theme settings → Pre-launch mode → Store mode switches the whole store between "Pre-launch preview"
and "Live store". Nothing is deleted. Every pre-launch change is a Liquid condition on
`settings.store_mode`, or a block-level **Show** setting (`mode_visibility`: Always / Only when live /
Only during pre-launch) used by benefits, FAQ questions and product page blocks.

- Purchasing off:
  - `snippets/prelaunch-buy` replaces the buy form.
  - No cart drawer, cart icon, quick add, express checkout or installment messages.
  - The cart page shows a closed notice.
  - A capture-phase submit guard blocks `/cart` and `/checkout` posts.
- No pressure or promises:
  - No prices (optional "estimated launch price"), compare-at prices or sale badges.
  - No stock messages, stock filter or countdowns.
  - No shipping or checkout claims, refund or shipping policy links, or payment icons.
  - Product JSON-LD carries no offer.
- Look: status label with an amber `status-dot`. "Coming soon" is an outline button, "I'm interested"
  is the primary button and turns amber once counted. A Panel-colored note explains the preview. On
  phones, a sticky bottom bar (`.interest-bar`) appears while the main button is off screen.
- AI labels: products tagged with Theme settings → AI labels → Product tag (default `ai-generated`) show
  a sparkle badge on cards and a badge plus note on the product page, in both modes.
- Analytics: `theme.js` → `analytics` sends `landing`, `product_view`, `coming_soon_tap` and `interest`
  to Umami or Plausible, dispatches `ledopia:track` and calls `Shopify.analytics.publish`. It is off for
  Do Not Track / Global Privacy Control, the theme editor, and devices opened with `?analytics=off`.
