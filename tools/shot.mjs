/**
 * Screenshot helper for visual QA.
 *   node tools/shot.mjs <url-or-path> <out.png> [width] [height] [fullPage]
 */
import { chromium } from 'playwright';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [target, out, w = '1440', h = '900', full = 'false'] = process.argv.slice(2);

// Local paths are served over HTTP rather than opened as file:// — Chrome
// refuses to load the self-hosted fonts from a null origin.
const remote = /^https?:/.test(target);
const site = remote ? null : await startServer(ROOT);
const url = remote ? target : `${site.origin}/${target.replace(/^\.?\//, '')}`;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready).catch(() => {});
await page.waitForTimeout(900);

// Full-page shots need a scroll pass first, or scroll-reveal content is blank.
if (full === 'true') {
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 130));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 900));
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1400);
}
await page.screenshot({ path: out, fullPage: full === 'true' });
await browser.close();
await site?.close();
if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
else console.log('no console errors');
