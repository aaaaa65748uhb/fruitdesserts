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

## Motion philosophy
Quiet and quick: hovers 150–200ms, image zoom 400ms on `--ease-ui`, drawers 320ms in and
200ms out on `--ease-drawer`, one short stagger on product grids. Nothing loops. Everything
is disabled under `prefers-reduced-motion`.
