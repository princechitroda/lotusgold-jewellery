# Lotus Gold Jewellery — delivery plan

Status of this repository: **Phase 1 and 2 are built.** Every page in the site map works as a
real store — browse, filter, search, choose a variant, add to bag, check out. What follows is
what it takes to turn that into a live Shopify storefront taking money.

---

## Phase 0 — Sign-off (client)

Nothing starts until these three are settled.

1. **Direction.** Walk the built site, not a mockup. Dark teal + gold foil, serif over sans,
   slow motion, macro product photography.
2. **Catalogue.** Which pieces launch, at what prices, in which categories. The build assumes
   4 categories and 5 collections; both are configurable but the copy is written around them.
3. **Photography.** See below — this is the long pole and it should start immediately.

---

## Phase 1 — Design system ✅ built

Tokens, typography, components, motion language. `assets/css/tokens.css` is the single source
of truth: colour, type scale, spacing, easing, depth.

Delivered: buttons, badges, cards, drawers, overlays, forms with inline validation, accordions,
filters, toasts, empty states, header/footer, mobile nav, search.

---

## Phase 2 — Front-end build ✅ built

All eight templates, fully interactive, with a client-side cart that persists across pages.
Runs with no framework and no build step at the browser.

Also delivered: the WebGL layer (`assets/js/gl.js`) driving the home hero and the product 360°
preview, and the QA harness (`npm run qa`) that screenshots every page at two widths and
drives the real purchase flows.

---

## Phase 3 — Photography

**Start this now; it gates the visual quality more than anything else in the plan.**

The Instagram archive is usable for social proof but not for a product grid — the crops,
white balance and backgrounds vary too much to sit next to each other.

What's needed per piece:

| View | Crop | Purpose |
|---|---|---|
| `front` | Packshot, centred, 4:5 | Cards, cart, search |
| `angled` | Three-quarter | Card hover, tiles |
| `detail` | Macro on the finish | Mega menu, premium section |
| `model` | Worn | Tiles, gallery |

Shoot spec: 4:5 portrait, 2000×2500 minimum, dark ground, single warm key from the upper left,
consistent distance so pieces are comparable in the grid. That is exactly the light the site is
designed around.

Two options, and the choice drives the timeline:

- **Full shoot** of the launch range — best result, needs a day per ~40 pieces plus retouching.
- **Staged.** Shoot the top 40 sellers first and launch on those; the placeholder art holds the
  layout for the rest without looking broken, and pieces get swapped in as they're shot.

Swapping is a data change: four paths per product in `assets/js/data.js`.

---

## Phase 4 — Shopify build

Port the templates onto the platform. The partial boundaries in `src/` were drawn to match
Shopify's, so this is a translation rather than a rebuild.

| This repo | Shopify |
|---|---|
| `src/layout.html` | `layout/theme.liquid` |
| `src/partials/*` | `sections/` + `snippets/` |
| `src/pages/index.html` | `templates/index.json` |
| `src/pages/product.html` | `templates/product.json` |
| `src/pages/shop.html` | `templates/collection.json` |
| `assets/js/store.js` | `/cart.js` AJAX API |

Work in this phase:

- Products, variants, options, collections and metafields set up in the admin
- Every home section exposed with a schema so the client can reorder and edit without a developer
- Collection filtering moved onto Shopify's Search & Discovery filters
- Search moved onto the predictive search API
- Inventory, SKUs and low-stock behaviour

---

## Phase 5 — Payments and operations

- **Razorpay** for UPI, cards and net banking
- **Cash on delivery**, with the ₹30 handling fee the build already prices in — and a rule for
  which PIN codes it's offered to
- Shipping zones and the free-delivery-over-₹999 threshold
- GST configuration and invoice templates
- Order confirmation, dispatch and delivery notifications over email **and WhatsApp** — this
  audience lives on WhatsApp, and the site is built to hand off to it at every step
- Wholesale enquiries routed to a real inbox, ideally with a tagged customer record

---

## Phase 6 — Launch readiness

- Domain, DNS, SSL
- Analytics and conversion tracking; Meta pixel if they're running Instagram ads
- Google Business Profile linked from both store locations
- SEO: the build already ships `JewelryStore` and `Product` structured data, meta descriptions
  and Open Graph tags — this phase adds sitemap, robots and Search Console
- Carry the self-hosted fonts across as theme assets (already done here — see `npm run fonts`);
  they must not revert to a Google Fonts link during the Shopify port
- Performance pass on real devices over a 4G connection; the audience is mobile-first
- Cross-browser and real-device testing, including a low-end Android where WebGL will fall back
- A staff walkthrough: how to add a product, change a price, read an order

---

## Sequencing

Photography (Phase 3) runs in parallel with the Shopify build (Phase 4) — neither blocks the
other, and photography is the longer of the two. Payments (Phase 5) can only be tested once the
store exists, so it follows Phase 4. Phase 6 needs everything else finished.

The single biggest risk to the launch date is the photo shoot. Everything else is scheduled
work; that one depends on stock availability, a photographer and the client's time.

---

## Open questions for the client

1. How many pieces launch online — the full 1000+, or a curated few hundred?
2. Is the ₹999 free-delivery threshold right, and is ₹30 the correct COD handling fee?
3. Which PIN codes should COD be offered to?
4. Should wholesale buyers get a login with rates shown inline, or stay on the enquiry flow?
5. Do both stores share one stock pool, or does inventory need splitting per location?
6. Who maintains the site day to day, and what do they need to be able to change themselves?
