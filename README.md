# Lotus Gold Jewellery — storefront build

A complete, working storefront for Lotus Gold Jewellery (Sagwara & Banswara, Rajasthan):
1gm gold-plated, anti-tarnish jewellery sold to both retail customers and wholesale buyers.

This repository is the **design and front-end build**. Every page in the site map is
implemented and interactive — browsing, filtering, search, variants, cart, and a checkout
flow — so the concept can be reviewed as a real store rather than as flat mockups.

```bash
npm install          # only needed for the QA tooling
npm run build        # assemble src/ → HTML at the repo root
npm run serve        # http://localhost:4173
```

No bundler, no framework, no runtime dependencies. **View it over `npm run serve`, not by
double-clicking `index.html`** — the fonts are self-hosted, and Chrome refuses to load a font
from a `file://` page. Everything else works either way; from the filesystem you'd just get
the fallback typefaces.

**Live demo:** https://princechitroda.github.io/lotusgold-jewellery/

---

## What's here

| Page | File | Notes |
|---|---|---|
| Home | `index.html` | WebGL hero, collections, bestsellers, premium line, stores, Instagram |
| Shop | `shop.html` | Filter by category / collection / price, sort, URL-synced state |
| Product | `product.html?handle=…` | Gallery + 3D preview, variants, cart, size guide, related |
| Wholesale | `wholesale.html` | Separate enquiry flow, rate tiers, WhatsApp hand-off |
| Our Story | `story.html` | Family-business narrative, timeline, store photography |
| Stores | `stores.html` | Both locations, hours, directions, WhatsApp, FAQ |
| Bag | `cart.html` | Line editing, free-delivery progress, recommendations |
| Checkout | `checkout.html` | Contact, address, UPI / card / COD, confirmation |

Plus a site-wide search overlay (press `/`), a slide-out bag, and a mobile nav.

---

## Structure

```
src/                    Page sources — the only place to edit HTML
  layout.html             document shell (head, meta, JSON-LD)
  partials/               header, footer, announce, cart drawer, mobile nav
  pages/                  one file per page, with a JSON metadata header
assets/
  css/  tokens · components · pages
  js/   data · store · ui · gl · one script per page
  img/  generated product, brand and store art
tools/                  build, asset generation, QA
docs/delivery-plan.md   phased build plan and estimates
```

`npm run build` expands `{{> partial}}` and `{{variable}}` into the HTML at the repo root.
Partial boundaries were drawn where Shopify's will be — see below.

---

## The 3D layer

`assets/js/gl.js` is a self-contained WebGL renderer, written for this project rather than
pulled from a library. It drives two surfaces:

- the **home hero** — a gold solitaire turning slowly, lit by a procedural studio
  environment, with drifting gold dust and pointer parallax;
- the **product 360° preview** — the same renderer with drag-to-turn, mounted on demand
  the first time someone opens the 3D tab.

Why not Three.js: the whole renderer is ~19 KB uncompressed against roughly 600 KB for
Three, needs no texture or HDRI downloads (the lighting environment is computed in the
shader), and gives exact control over how the gold reads against the brand's teal. On a
jewellery site the metal *is* the product, so that control is worth having.

It degrades cleanly. No WebGL, a lost context, or `prefers-reduced-motion` all fall back to
the static art behind the canvas — nothing breaks, nothing spins.

The 3D preview appears only on rings and bangles, where the model honestly represents the
piece. Neck pieces and earrings show the photography gallery instead. Per-product models can
be added later without touching the page.

---

## Photography

**The generated art in `assets/img/products/` is placeholder.** It exists so the grid,
the gallery and the cards can be judged with consistent imagery, and so nothing looks
half-built during review.

`tools/gen-assets.mjs` draws each piece as SVG; `tools/fit-assets.mjs` then opens every file
in a real renderer, measures the drawn bounds, and bakes in the transform that lands it
inside a shared safe area. That second pass is what makes a ring, a jhumka and a rani haar
sit identically in the grid despite completely different silhouettes.

Each product carries four views — `front`, `angled`, `detail`, `model` — matching the crops
the real shoot should deliver:

| View | Crop | Used by |
|---|---|---|
| `front` | Packshot, centred | Cards, cart, search |
| `angled` | Three-quarter | Card hover, collection tiles |
| `detail` | Macro | Mega menu, premium section |
| `model` | Worn | Collection tiles, gallery |

**Swapping in the real photography** is a data change, not a layout change: replace the four
paths on each product in `assets/js/data.js`. Shoot at 4:5 portrait, 2000×2500 minimum, on a
dark ground with a single warm key from the upper left — that is the light the whole site is
designed around.

---

## Moving onto Shopify

The build was written to port rather than to be rewritten:

| This repo | Shopify |
|---|---|
| `src/layout.html` | `layout/theme.liquid` |
| `src/partials/*.html` | `sections/` and `snippets/` |
| `src/pages/index.html` | `templates/index.json` + section schema |
| `src/pages/product.html` | `templates/product.json` |
| `src/pages/shop.html` | `templates/collection.json` |
| `assets/js/data.js` | Storefront API / Liquid objects |
| `assets/js/store.js` | `/cart.js` AJAX API |
| `checkout.html` | Shopify checkout + Razorpay + COD |

`store.js` deliberately mirrors Shopify's cart shape (`add` / `setQty` / `remove` /
`subscribe`, `compareAtPrice`, variant ids), so the swap touches that one file. Product
data uses handles, options and variants for the same reason.

Prices are plain fixed rupee values — which is the whole reason a real checkout works for
this business. Nothing here is tied to a daily gold rate.

---

## Design system

Tokens live in `assets/css/tokens.css`.

- **Base** deep teal, `#04120F` → `#1B6B60`, taken from the logo badge
- **Accent** gold foil, `#8A6D1F` → `#FBF1CF`, used as gradient rather than flat fill
- **Support** maroon `#7B1E28`, from the storefront signage — sale and wholesale only
- **Type** Cormorant Garamond (display) over Jost (UI), with system fallbacks that hold the
  layout if the webfonts are slow. Prices are pinned to lining, tabular figures — Cormorant
  defaults to oldstyle, which is right for editorial numerals and wrong for a price tag
- **Motion** 520–900ms, `cubic-bezier(.22,1,.36,1)`. Reveals, glints and rotation only —
  nothing bounces. Fully disabled under `prefers-reduced-motion`.

### Fonts

Both faces are **self-hosted** — no request to Google, no extra DNS lookup, nothing to fail on
a slow mobile connection. `npm run fonts` re-fetches them:

```bash
npm run fonts        # → assets/fonts/*.woff2 + assets/css/fonts.css
```

They're variable fonts (`wght@300..700`), so one file per family and style covers every weight
in the design and comes in smaller than the static instances would. Latin and latin-ext only —
latin-ext is what carries ₹ (U+20B9). 184 KB total across six faces, `font-display: swap`, with
the two faces that set the first paint preloaded.

---

## Deploying

The site is static, so GitHub Pages serves it as-is. `.github/workflows/deploy-pages.yml`
rebuilds `src/` and publishes on every push to the default branch.

One-time setup: **Settings → Pages → Source: GitHub Actions**. After that it is automatic.

The workflow fails the build if the committed HTML has drifted from `src/`, so the deployed
site can never quietly disagree with the source.

All paths in the build are relative, so the site works from a subpath
(`/lotusgold-jewellery/`) as well as from a domain root — verified, no 404s.

---

## QA

```bash
npm run qa        # behaviour + screenshots
npm run audit     # cross-device layout and touch targets
npm run check     # build, then both
```

`qa` loads every page at desktop and mobile widths over a local server, captures full-page
screenshots into `.qa/`, records console and JS errors, and drives the real flows: filtering,
quick-add, cart persistence, variant selection, the 3D viewer, search, COD totals, form
validation, and checkout completion.

`audit` loads every page at ten real device widths from 320px to 1920px and fails on
horizontal overflow, elements escaping the viewport, touch targets under 44×44px, and
controls packed closer than 8px. Thresholds come from the ui-ux-pro-max UX database
(`.claude/skills/ui-ux-pro-max/data/ux-guidelines.csv`).

---

## Accessibility and touch

Keyboard reachable throughout, visible gold focus rings, `Escape` closes every overlay,
skip link, labelled controls and live regions on the cart and quantity steppers. Colour
contrast targets WCAG AA against the dark ground. All motion respects
`prefers-reduced-motion`.

Touch sizing is applied on the *pointer*, not the width — `(hover: none), (pointer: coarse)` —
so a touchscreen laptop gets the larger targets and a narrow desktop window does not.
Controls meet 44×44px with 8px separation, taps lose the 300ms delay and the grey highlight,
and overlays contain their scroll so the page behind them stays put. Anything that reveals on
hover (quick-add, collection blurbs) is pinned open where there is no pointer.

Below 400px the brand tagline and the header search icon step aside so the wordmark and the
bag both fit at 320px; search moves into the menu rather than disappearing.

`npm run audit` enforces all of this.

---

## Known gaps

- Forms have no backend — the wholesale enquiry and checkout render confirmations and hand
  off to WhatsApp. Wiring is a Shopify-side task.
- The Instagram section is a static grid; the live build should use the Basic Display API or
  a scheduled sync rather than a client-side embed.
- The store locator is a stylised panel rather than an embedded map, to avoid shipping a
  third-party script and an API key into a concept build. Both pins link out to Google Maps.
- Product copy, prices and review counts are representative and need the client's real
  catalogue.
