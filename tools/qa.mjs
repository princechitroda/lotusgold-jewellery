/**
 * Visual + behavioural QA sweep.
 * Loads every page, records console/page errors, exercises the cart and the
 * filters, and writes full-page screenshots.
 *
 *   node tools/qa.mjs [outDir]
 */

import { chromium } from 'playwright';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { startServer } from './serve.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(process.argv[2] || join(ROOT, '.qa'));
mkdirSync(OUT, { recursive: true });

const PAGES = [
  ['index.html', ''],
  ['shop.html', ''],
  ['shop.html', '?category=earrings'],
  ['product.html', '?handle=solitaire-halo-ring'],
  ['product.html', '?handle=rani-haar-layered'],
  ['wholesale.html', ''],
  ['story.html', ''],
  ['stores.html', ''],
  ['cart.html', ''],
  ['checkout.html', ''],
];

// Over HTTP, not file://: Chrome blocks self-hosted fonts from a null origin,
// and screenshots without the real typefaces aren't worth much.
const site = await startServer(ROOT);

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const problems = [];

async function open(page, file, query) {
  const errs = [];
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  page.on('pageerror', (e) => errs.push('JS: ' + e.message));
  page.on('console', (m) => {
    // Google Fonts is unreachable inside the sandbox; that's environment, not code.
    if (m.type() === 'error' && !/fonts\.googleapis|ERR_CONNECTION|ERR_NAME/.test(m.text())) {
      errs.push('console: ' + m.text());
    }
  });
  await page.goto(`${site.origin}/${file}${query}`, { waitUntil: 'domcontentloaded' });
  // Give webfonts a beat to land before anything is measured or captured.
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(600);
  return errs;
}

/* ------------------------------------------------- desktop + mobile shots */

/** Cart and checkout only tell their story with something in the bag. */
const SEED = [
  { handle: 'jaipur-jhumka', variantId: 'jaipur-jhumka--default', qty: 1 },
  { handle: 'solitaire-halo-ring', variantId: 'solitaire-halo-ring--16', qty: 2 },
  { handle: 'kundan-choker', variantId: 'kundan-choker--18 in', qty: 1 },
];

for (const [width, height, tag] of [[1440, 950, 'desktop'], [390, 844, 'mobile']]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await open(page, 'index.html', '');
  await page.evaluate((seed) => localStorage.setItem('lg-cart-v1', JSON.stringify(seed)), SEED);
  for (const [file, query] of PAGES) {
    const errs = await open(page, file, query);
    // Reveal-on-scroll means a full-page shot needs a scroll pass first.
    await page.evaluate(async () => {
      const step = window.innerHeight * 0.8;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 130));
      }
      // Dwell at the foot so the last section's reveals land before capture.
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => setTimeout(r, 900));
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1400);
    const name = file.replace('.html', '') + (query ? query.replace(/[?=]/g, '-') : '');
    await page.screenshot({ path: join(OUT, `${tag}-${name}.png`), fullPage: true });
    if (errs.length) problems.push(`${tag} ${file}${query}\n  ` + errs.join('\n  '));
  }
  await page.close();
}

/* ----------------------------------------------------------- behaviour */

const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
const flow = [];

async function check(label, fn) {
  try {
    const detail = await fn();
    flow.push(`  ✓ ${label}${detail ? ' — ' + detail : ''}`);
  } catch (e) {
    flow.push(`  ✗ ${label} — ${e.message}`);
    problems.push(`flow: ${label} — ${e.message}`);
  }
}

await open(page, 'shop.html', '');
await page.evaluate(() => localStorage.removeItem('lg-cart-v1'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);

await check('shop renders all products', async () => {
  const n = await page.locator('.product-card').count();
  if (n !== 24) throw new Error(`expected 24 cards, got ${n}`);
  return `${n} cards`;
});

await check('category filter narrows the grid + URL', async () => {
  await page.click('[data-cat="earrings"]');
  await page.waitForTimeout(250);
  const n = await page.locator('.product-card').count();
  if (n !== 8) throw new Error(`expected 8 earrings, got ${n}`);
  if (!page.url().includes('category=earrings')) throw new Error('URL not updated');
  return `${n} earrings, URL synced`;
});

await check('price filter applies', async () => {
  await page.fill('[data-filter-price]', '600');
  await page.dispatchEvent('[data-filter-price]', 'input');
  await page.waitForTimeout(250);
  const n = await page.locator('.product-card').count();
  if (n === 0 || n === 8) throw new Error(`price filter had no effect (${n})`);
  return `${n} under ₹600`;
});

await check('clear resets filters', async () => {
  await page.click('[data-filter-clear]');
  await page.waitForTimeout(250);
  const n = await page.locator('.product-card').count();
  if (n !== 24) throw new Error(`expected 24 after clear, got ${n}`);
  return 'back to 24';
});

await check('quick-add fills the bag and opens the drawer', async () => {
  const card = page.locator('.product-card', { has: page.locator('[data-add]') }).first();
  await card.hover();
  await card.locator('[data-add]').click();
  await page.waitForTimeout(500);
  const open = await page.locator('[data-cart-drawer]').evaluate((d) => d.classList.contains('is-open'));
  if (!open) throw new Error('drawer did not open');
  const count = await page.locator('[data-cart-count]').first().textContent();
  if (count.trim() !== '1') throw new Error(`badge shows ${count}`);
  return 'drawer open, badge 1';
});

await check('cart survives navigation', async () => {
  await open(page, 'cart.html', '');
  const rows = await page.locator('.cart-row').count();
  if (rows !== 1) throw new Error(`expected 1 row, got ${rows}`);
  return 'persisted via localStorage';
});

await check('quantity stepper updates totals', async () => {
  const before = await page.locator('[data-sum-total]').textContent();
  await page.click('.cart-row [data-qty="1"]');
  await page.waitForTimeout(250);
  const after = await page.locator('[data-sum-total]').textContent();
  if (before === after) throw new Error(`total unchanged at ${after}`);
  return `${before.trim()} → ${after.trim()}`;
});

await check('PDP variant selection + add to bag', async () => {
  await open(page, 'product.html', '?handle=solitaire-halo-ring');
  const swatches = await page.locator('.swatch').count();
  if (swatches !== 9) throw new Error(`expected 9 sizes, got ${swatches}`);
  const before = Number(await page.locator('[data-cart-count]').first().textContent());
  await page.locator('.swatch:not([disabled])').nth(3).click();
  const chosen = await page.locator('.swatch[aria-pressed="true"]').textContent();
  await page.click('[data-p-add]');
  await page.waitForTimeout(400);
  const after = Number(await page.locator('[data-cart-count]').first().textContent());
  if (after !== before + 1) throw new Error(`badge went ${before} → ${after}`);
  // The drawer opens over the page; close it so later steps aren't blocked by the scrim.
  await page.click('[data-cart-close]');
  await page.waitForTimeout(400);
  return `${swatches} sizes, picked ${chosen.trim()}, badge ${before} → ${after}`;
});

await check('PDP 3D preview mounts on demand', async () => {
  await page.click('[data-thumb="3d"]');
  await page.waitForTimeout(1200);
  const live = await page.locator('[data-3d-canvas]').evaluate((c) => c.classList.contains('is-live'));
  if (!live) throw new Error('canvas never went live');
  await page.screenshot({ path: join(OUT, 'flow-pdp-3d.png') });
  return 'WebGL viewer live';
});

await check('PDP for a necklace hides the 3D tab', async () => {
  await open(page, 'product.html', '?handle=rani-haar-layered');
  const n = await page.locator('[data-thumb="3d"]').count();
  if (n !== 0) throw new Error('3D tab should not show for neck pieces');
  return 'photo gallery only';
});

await check('unknown handle shows the not-found state', async () => {
  await open(page, 'product.html', '?handle=does-not-exist');
  const shown = await page.locator('[data-pdp-missing]').isVisible();
  if (!shown) throw new Error('missing-product state not shown');
  return '';
});

await check('search finds pieces', async () => {
  await open(page, 'index.html', '');
  await page.click('[data-search-open]');
  await page.fill('[data-search-input]', 'jhumka');
  await page.waitForTimeout(300);
  const hits = await page.locator('.search-hit').count();
  if (hits < 3) throw new Error(`only ${hits} hits for "jhumka"`);
  await page.screenshot({ path: join(OUT, 'flow-search.png') });
  return `${hits} hits`;
});

await check('checkout totals react to COD', async () => {
  await open(page, 'checkout.html', '');
  const before = await page.locator('[data-sum-total]').textContent();
  await page.locator('label.choice', { has: page.locator('input[value="cod"]') }).click();
  await page.waitForTimeout(200);
  const after = await page.locator('[data-sum-total]').textContent();
  if (before === after) throw new Error('COD fee not applied');
  return `${before.trim()} → ${after.trim()}`;
});

await check('checkout blocks an empty form', async () => {
  await page.click('[data-place-order]');
  await page.waitForTimeout(300);
  const shown = await page.locator('[data-order-success]').isVisible();
  if (shown) throw new Error('submitted without required fields');
  const errors = await page.locator('.field.has-error').count();
  if (!errors) throw new Error('no inline errors surfaced');
  return `${errors} fields flagged`;
});

await check('checkout completes with valid input', async () => {
  await page.fill('#c-name', 'Asha Patel');
  await page.fill('#c-phone', '9876543210');
  await page.fill('#c-email', 'asha@example.com');
  await page.fill('#c-address', '14 Bazaar Road');
  await page.fill('#c-city', 'Udaipur');
  await page.fill('#c-pin', '313001');
  await page.selectOption('#c-state', 'Rajasthan');
  await page.click('[data-place-order]');
  await page.waitForTimeout(500);
  const shown = await page.locator('[data-order-success]').isVisible();
  if (!shown) throw new Error('confirmation not shown');
  await page.screenshot({ path: join(OUT, 'flow-order-placed.png') });
  const badge = await page.locator('[data-cart-count]').first().textContent();
  if (badge.trim() !== '0') throw new Error(`cart not cleared (${badge})`);
  return 'confirmed, cart cleared';
});

await check('wholesale form validates then confirms', async () => {
  await open(page, 'wholesale.html', '');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);
  if (await page.locator('[data-wholesale-success]').isVisible()) throw new Error('submitted empty');
  await page.fill('#w-business', 'Shree Jewellers');
  await page.fill('#w-name', 'Ravi Sharma');
  await page.fill('#w-phone', '9876543210');
  await page.fill('#w-city', 'Udaipur');
  await page.selectOption('#w-state', 'Rajasthan');
  await page.selectOption('#w-qty', '200 – 499 pieces');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(400);
  if (!(await page.locator('[data-wholesale-success]').isVisible())) throw new Error('no confirmation');
  return 'blocked empty, accepted valid';
});

await page.close();
await browser.close();
await site.close();

console.log('\nBehaviour:\n' + flow.join('\n'));
console.log(`\nScreenshots → ${OUT}`);
if (problems.length) {
  console.log('\nPROBLEMS (' + problems.length + '):\n' + problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log('\nNo console errors, no failed flows.');
}
