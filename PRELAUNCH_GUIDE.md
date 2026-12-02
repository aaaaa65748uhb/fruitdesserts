# Ledopia pre-launch mode

The store stays fully designed and browsable, but **nothing can be bought**. Visitors see every product, photo and detail, and can tap **"I'm interested"** to send one anonymous count. You measure which products people want without selling anything, taking payments or promising delivery.

Everything is controlled by one switch:
**Online Store → Themes → Customize → Theme settings → Pre-launch mode → Store mode.**

| Store mode | What happens |
|---|---|
| Pre-launch preview | Purchasing is off and pre-launch messages are shown (current setting) |
| Live store | The original store comes back exactly as it was. Nothing was deleted. |

## What visitors see during pre-launch
- **Announcement bar:** "Pre-launch preview: nothing on this site is for sale yet." It links to the explanation on the home page.
- **Home page:**
  - A "Pre-launch preview · Not for sale yet" label in the hero.
  - Buttons "Explore the lights" and "How the preview works".
  - A benefits row about the preview (instead of shipping and checkout promises).
  - A "How the pre-launch preview works" section.
  - Pre-launch questions in the FAQ.
- **Product pages:**
  - A **Coming soon** button. Tapping it explains the product isn't for sale yet.
  - An **I'm interested** button, with "Anonymous. No email or account needed." under it.
  - A short pre-launch note.
  - On phones, a slim bar at the bottom keeps "I'm interested" within reach.
- **Product cards:** a "Coming soon" badge. No prices, no sale badges, no quick add.
- **Cart page:** "The cart is closed during the preview", with a link back to the products.
- **Footer:** "Pre-launch preview. Nothing is sold on this site yet, no payments are taken and no delivery dates are promised."

## What is switched off (and comes back when you go live)
- **Buying:**
  - Add to cart, quick add and the cart drawer.
  - The cart icon and the cart page.
  - Shop Pay and express checkout buttons, and installment messages.
  - As a backup, a script blocks any form that would send something to the cart or checkout.
- **Prices:**
  - Prices are hidden. You can choose to show an *estimated launch price* instead (Theme settings → Pre-launch mode).
  - Sale badges and "compare at" prices are never shown.
  - Price filters and price sorting are hidden while prices are hidden.
- **Promises and pressure:**
  - Stock messages ("In stock", "Only X left") and the stock filter.
  - Countdown timers.
  - Shipping, tracking and secure-checkout claims.
  - Refund and shipping policy links.
  - Payment icons.
- **Personal data:** email sign-up forms and the account/login link. You can turn sign-up forms back on in Theme settings → Pre-launch mode, but update your privacy policy first.
- **Search engines:** product data no longer advertises a price or "in stock".

There were no fake reviews or ratings in the theme. Shipping and checkout texts were not deleted: they are set to "Only when the store is live" and return automatically.

## Labeling AI-generated visuals
1. In Shopify admin, open **Products** and choose a product.
2. Under **Tags**, add `ai-generated` and click Save.

That product then shows:
- **"AI visuals"** on its card.
- **"AI-generated visuals"** on its product page, with this note: "Some images or videos of this product were made with AI to show the idea. The real product may look different."

You can change the tag name and the wording in **Theme settings → AI labels**. The label works in both modes.

On TikTok, also turn on TikTok's own **AI-generated content** label when you post AI videos.

## Analytics (privacy-friendly)
The theme sends five events. It never sends names, emails, IP-based IDs or cookies of its own.

| Event | When | Extra info |
|---|---|---|
| `landing` | First page of a visit | `source` (for example `tiktok`, `tiktok-app`, `direct`), `campaign`, `content`, `page` |
| `product_view` | A product page opens | `product` (the product's URL name) |
| `coming_soon_tap` | Someone taps "Coming soon" (they tried to buy) | `product` |
| `interest` | Someone taps "I'm interested" (once per product per device) | `product` |
| `not_found` | Someone opens an address that doesn't exist | `path` (the broken address) |

Visitors are not counted at all when:
- they have Do Not Track or Global Privacy Control turned on;
- they are viewing the site inside the theme editor.

**Set up Umami** (it has a free plan, and the account should be in a parent's name):
1. Create an account at umami.is and add your store's domain as a website.
2. Copy the **Website ID**.
3. In the theme editor, open **Theme settings → Privacy-friendly analytics**. Choose **Umami**, paste the ID and click **Save**.
4. **Stop counting your own visits:** on each of your phones and computers, open your store once with `?analytics=off` at the end of the address, for example `https://yourstore.com/?analytics=off`. A message confirms it. `?analytics=on` undoes it.

Plausible works the same way: choose Plausible and enter your domain. Shopify's own **Analytics** page also shows visits and traffic sources.

### Links for TikTok
Open this hidden page on your store:

```
https://yourstore.com/collections/all?view=links
```

It lists a ready link for the bio, for all products, and for every product, with the tracking tags already added. The addresses come straight from the store, so they always work.

1. Type the **video number** (1, 2, 3 …). Every link updates.
2. Tap **Copy** next to the product you show in that video, and paste it into TikTok.

The page isn't in the menu, search engines don't list it, and your visits to it aren't counted.

**If someone opens a wrong or old link anyway:**
- The "Page not found" page suggests the closest product, keeps the TikTok tracking tags, and shows a few more lights.
- In your analytics, the `not_found` event lists the broken address so you can fix it.

### Reading the results after 30 days
- **Traffic:** visits where source is `tiktok` or `tiktok-app`, broken down by `content` (which video).
- **Interest rate per product:** `interest` ÷ `product_view` for that product.
- **"Tried to buy" rate:** `coming_soon_tap` ÷ `product_view`. This is a strong demand signal.
- **Ranking:** products ranked by interest count give you the shortlist to launch.

## Shopify admin checklist (things a theme can't control)
The theme removes every way to buy *on the website*. These settings in Shopify admin make sure no order can be paid anywhere else either:

1. **Payments:** in Settings → Payments, don't activate a payment provider. Also remove manual methods such as Cash on Delivery or bank deposit. Then even a direct checkout link can't take a payment.
2. **Sales channels:** keep only **Online Store**. Remove or pause channels where people could buy directly, such as Shop, TikTok Shop, and Facebook & Instagram.
3. **AutoDS:** turn off automatic ordering, so nothing is ever bought from a supplier.
4. **Product texts:** descriptions copied from suppliers can contain claims you can't back up ("best", "100% waterproof", review quotes). Edit them in Products.
5. **Menus:** in Online Store → Navigation, remove menu links to shipping or returns pages while in pre-launch.
6. **Privacy policy:** in Settings → Policies, add one sentence: "We count anonymous visits, product views and 'I'm interested' taps to measure interest. We don't collect names, emails or payment details."
7. **Public access:**
   - Removing the store password needs a paid Shopify plan.
   - Shopify's terms require the account holder to be an adult, so the account and plan should be in a parent's name.

## Going live later
1. Register the business, and set up payments and shipping in Shopify admin.
2. Set prices in AutoDS and remove any fake "compare at" prices.
3. **Theme settings → Pre-launch mode → Store mode → Live store**, then Save.

Everything returns automatically: cart, checkout, express checkout, prices, shipping texts, policies and sign-up forms. The pre-launch blocks hide themselves.
