# Fonts

Both families are self-hosted rather than loaded from Google Fonts, so the site
makes no third-party requests. Regenerate with `npm run fonts`
(`tools/fetch-fonts.mjs`) — do not edit `assets/css/fonts.css` by hand.

| Family | Role | Licence |
|---|---|---|
| Cormorant Garamond | Display / headings | SIL OFL 1.1 — `OFL-Cormorant-Garamond.txt` |
| Jost | Body / UI | SIL OFL 1.1 — `OFL-Jost.txt` |

Both are variable fonts (`wght` 300–700), so one file per family and style covers
every weight the design uses. Only the `latin` and `latin-ext` subsets ship;
`latin-ext` is what carries the rupee sign (U+20B9).

The SIL Open Font License permits bundling and redistribution with a work like
this, provided the licence text travels with the fonts — that is what the two
`OFL-*.txt` files above are for. Keep them alongside the `.woff2` files when the
theme moves onto Shopify.
