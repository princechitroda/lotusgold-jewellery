/**
 * Cross-device audit.
 *
 * Loads every page at real device widths and reports the things that make a
 * site feel rough on a phone: horizontal overflow, elements escaping the
 * viewport, touch targets under 44px, and targets packed closer than 8px.
 *
 * Thresholds come from the ui-ux-pro-max UX database
 * (.claude/skills/ui-ux-pro-max/data/ux-guidelines.csv):
 *   Touch / Touch Target Size    High    minimum 44x44px
 *   Touch / Touch Spacing        Medium  minimum 8px between targets
 *   Responsive / Horizontal Scroll High  content must fit the viewport
 *
 *   node tools/responsive-audit.mjs
 */

import { chromium } from 'playwright';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const WIDTHS = [
  [320, 568, 'iPhone SE (smallest in use)'],
  [360, 800, 'common budget Android'],
  [390, 844, 'iPhone 14'],
  [414, 896, 'large phone'],
  [768, 1024, 'tablet portrait'],
  [834, 1112, 'tablet landscape-ish'],
  [1024, 768, 'small laptop'],
  [1280, 800, 'laptop'],
  [1440, 900, 'desktop'],
  [1920, 1080, 'large desktop'],
];

const PAGES = [
  'index.html',
  'shop.html',
  'product.html?handle=solitaire-halo-ring',
  'wholesale.html',
  'story.html',
  'stores.html',
  'cart.html',
  'checkout.html',
];

const MIN_TARGET = 44;
const MIN_GAP = 8;

const site = await startServer(ROOT);
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const findings = [];

for (const [width, height, label] of WIDTHS) {
  const page = await browser.newPage({
    viewport: { width, height },
    // hasTouch flips (hover:none)/(pointer:coarse), which the CSS keys off.
    hasTouch: width < 1024,
    isMobile: width < 768,
  });

  for (const path of PAGES) {
    await page.goto(`${site.origin}/${path}`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    // Seed a bag so cart/checkout render their real layouts.
    if (/cart|checkout/.test(path)) {
      await page.evaluate(() =>
        localStorage.setItem(
          'lg-cart-v1',
          JSON.stringify([
            { handle: 'jaipur-jhumka', variantId: 'jaipur-jhumka--default', qty: 1 },
            { handle: 'solitaire-halo-ring', variantId: 'solitaire-halo-ring--16', qty: 2 },
          ])
        )
      );
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready).catch(() => {});
    }
    await page.waitForTimeout(400);

    const result = await page.evaluate(
      ([minTarget, minGap]) => {
        const out = { overflow: null, escapes: [], small: [], tight: [] };
        const doc = document.documentElement;

        if (doc.scrollWidth > doc.clientWidth + 1) {
          out.overflow = { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth };
        }

        const describe = (el) => {
          const id = el.id ? `#${el.id}` : '';
          const cls = typeof el.className === 'string' && el.className
            ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
            : '';
          return (el.tagName.toLowerCase() + id + cls).slice(0, 60);
        };

        const visible = (el) => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };

        // Anything sticking out past the right edge of the viewport.
        for (const el of document.querySelectorAll('body *')) {
          if (!visible(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.right > doc.clientWidth + 1.5 && r.width <= doc.clientWidth) {
            const cs = getComputedStyle(el);
            // Deliberately offscreen things (drawers, overlays) are fine.
            if (cs.position === 'fixed' || el.closest('[data-cart-drawer],[data-mobile-nav],[data-search],.filters')) continue;
            out.escapes.push({ el: describe(el), right: Math.round(r.right) });
          }
        }

        // Interactive controls that are too small or too close together.
        const targets = [...document.querySelectorAll('a[href], button, input, select, textarea, [role="tab"]')]
          .filter(visible)
          .filter((el) => !el.closest('[data-cart-drawer],[data-mobile-nav],[data-search]'))
          .map((el) => ({ el, r: el.getBoundingClientRect() }));

        for (const { el, r } of targets) {
          // Inline text links inside a paragraph are exempt — the rule is for
          // standalone controls, not words in a sentence.
          const inline = getComputedStyle(el).display === 'inline' && el.closest('p, li, .crumbs');
          if (inline) continue;
          // Product titles use the stretched-link pattern: an ::after covers the
          // whole card, so the real touch target is the card, not the text.
          if (el.closest('.product-card__name')) continue;

          // Half-pixel tolerance: sub-pixel layout lands a 44px control on
          // 43.997 and that is not a real defect.
          const tol = 0.5;
          // A text link in a vertical list is only as wide as its words, and has
          // no horizontal neighbour to mis-tap. Judge those on height alone,
          // against the WCAG 2.5.8 AA floor of 24px for the narrow axis.
          const listLink = el.closest('.footer__list, .crumbs, .mobile-nav');
          const okWidth = listLink ? r.width >= 24 - tol : r.width >= minTarget - tol;
          if (!okWidth || r.height < minTarget - tol) {
            out.small.push({ el: describe(el), w: Math.round(r.width), h: Math.round(r.height) });
          }
        }

        for (let i = 0; i < targets.length; i++) {
          for (let j = i + 1; j < targets.length; j++) {
            const a = targets[i].r;
            const b = targets[j].r;
            if (targets[i].el.contains(targets[j].el) || targets[j].el.contains(targets[i].el)) continue;
            const dx = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
            const dy = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom));
            const overlapsOnAnAxis = dx === 0 || dy === 0;
            const gap = dx === 0 ? dy : dy === 0 ? dx : Math.hypot(dx, dy);
            if (!overlapsOnAnAxis || gap <= 0 || gap >= minGap) continue;
            // Two large stacked rows (an accordion, a nav list) separated by a
            // hairline aren't a mis-tap risk — the target is big and obvious.
            // Only flag when a control is already at or under the size floor in
            // the direction they're adjacent.
            const along = (r) => (dx === 0 ? r.height : r.width);
            if (along(a) >= minTarget && along(b) >= minTarget) continue;
            out.tight.push({ a: describe(targets[i].el), b: describe(targets[j].el), gap: Math.round(gap) });
          }
        }
        return out;
      },
      [MIN_TARGET, MIN_GAP]
    );

    const where = `${width}px ${path}`;
    if (result.overflow) {
      findings.push(`OVERFLOW  ${where} — page is ${result.overflow.scrollWidth}px wide in a ${result.overflow.clientWidth}px viewport`);
    }
    const uniq = (list, key) => [...new Map(list.map((x) => [key(x), x])).values()];

    for (const e of uniq(result.escapes, (x) => x.el).slice(0, 4)) {
      findings.push(`ESCAPES   ${where} — ${e.el} extends to ${e.right}px`);
    }
    // Touch sizing only matters where there's a touch screen.
    if (width < 1024) {
      for (const s of uniq(result.small, (x) => x.el).slice(0, 6)) {
        findings.push(`SMALL     ${where} — ${s.el} is ${s.w}×${s.h} (min ${MIN_TARGET})`);
      }
      for (const t of uniq(result.tight, (x) => x.a + x.b).slice(0, 4)) {
        findings.push(`TIGHT     ${where} — ${t.a} / ${t.b} only ${t.gap}px apart (min ${MIN_GAP})`);
      }
    }
  }

  await page.close();
  console.log(`checked ${String(width).padStart(4)}px  ${label}`);
}

await browser.close();
await site.close();

console.log('\n' + '='.repeat(72));
if (!findings.length) {
  console.log('No responsive or touch-target issues found.');
} else {
  console.log(`${findings.length} issues:\n`);
  console.log(findings.join('\n'));
  process.exitCode = 1;
}
