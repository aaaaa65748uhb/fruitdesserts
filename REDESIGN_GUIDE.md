# Ledopia redesign: install, review, approve

The redesign is a **separate theme**. Your current theme stays exactly as it is.

| | |
|---|---|
| Upload file | `ledopia-redesign-theme.zip` |
| Theme folder | `ledopia-theme/` (the original is in `shopify-theme/`) |
| Theme name in Shopify | **Ledopia** |

## 1. Back up your current theme (30 seconds)
1. Shopify admin → **Online Store → Themes**.
2. On your current live theme, click **⋯ → Duplicate**.

You now have a backup copy, even though the new theme doesn't touch the current one.

## 2. Upload the redesign without publishing it
1. **Add theme → Upload zip file**, and choose `ledopia-redesign-theme.zip`.
2. It appears under **Theme library** as "Ledopia". Visitors don't see it.
3. Click **⋯ → Preview** to look at it on your computer or phone.
4. Click **Customize** to edit it.

If Shopify shows an error after uploading, send a screenshot. Every file passed Shopify's own checker and a template check before packaging.

## 3. Two things to set in the editor (Customize)
1. **Home page → Cinema hero → Photo:** choose `hero-image-sunset.jpg` from your library.
   - Without a photo, the hero shows animated light on black, which also looks good.
   - Move the **Lamp position** sliders so the glow sits on the lamp in your photo.
2. **Product showcase → Collection:** check it is set to **All products** (it is by default).

## 4. What's new
- **Cinema hero:** full screen, with animated light, giant editorial headline and a scroll cue.
- **Mood room:** an illustrated bedroom that visitors relight. The moods are Sunset, Aurora, Galaxy, Moonlight, Neon and Lights off. Each mood links to matching products.
  - On product pages, a "See it in a room" version opens in that product's mood.
- **Scroll story:** words light up as you scroll, next to drifting light tiles.
- **Product showcase:** an editorial grid with a "Shop by mood" feature tile.
- **Before / after:** drag the line to compare a ceiling light with Ledopia light.
  - You can upload two real photos of a room instead (Before / after → Use your own photos).
- **Product cards:**
  - **Clean names:** "Moon Lamp" instead of the long supplier title, with a small label.
  - **Same look for every photo:** a dark stage with each product's mood light, so supplier photos sit together.
  - **I'm interested from the card:** in pre-launch, a heart sends an anonymous "I'm interested" right there.
- **Product page:**
  - Large serif title with the full supplier name underneath, and a glow taken from the product photo.
  - The same Coming soon, I'm interested and AI-label system as before.
- **Navigation:** a header that's transparent over the hero, a full-screen animated menu with a "Mood room" link, and smooth page transitions.
- **Footer:** the Ledopia logo as a giant, faint wordmark.

## 5. Make it look even better (optional)
- **Clean names:** Theme settings → **Product names**. One line per product:
  ```
  phrase from the title = Name | Label | mood
  ```
  It's already filled in for your products.
- **Consistent card photos:** for the most premium look, give each product a dark "lifestyle" photo as its first image.
  - Or add a product metafield `custom.card_image` (type: file / image) for a special card photo that doesn't change the product gallery.
- **Feature a product** instead of the mood tile: Product showcase → **Large first tile → First product**. Only do this if the first product's photo is strong.

## 6. Still included and unchanged
- **Pre-launch:** pre-launch mode, with cart, checkout and payments off.
- **Interest and labels:** "Coming soon" and "I'm interested", and the AI-generated visuals labels.
- **Analytics:** with 3 new events:
  - `mood_select`: which mood people try;
  - `compare_slide`: someone used the before/after slider;
  - `interest` with `source: card`: a heart was tapped on a card.
- **Owner tools:** the `?analytics=off` owner switch, the TikTok links page (`/collections/all?view=links`), and the smart 404 page.

## 7. Approve and publish
1. When you're happy with the preview, click **Publish** on the "Ledopia" theme.
2. To go back, publish the duplicate you made in step 1.

Nothing is lost either way.
