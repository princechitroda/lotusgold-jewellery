/**
 * Composition pass. Opens every generated product SVG in a real renderer,
 * measures the piece's rendered bounding box, and bakes in the transform that
 * lands it inside the shared safe area. This is what makes a ring, a jhumka
 * and a rani haar sit identically in the grid despite completely different
 * silhouettes — the same job an art director does when cropping a shoot.
 *
 *   node tools/fit-assets.mjs
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['assets/img/products', 'assets/img/social'];

/** Safe area per view: [centreX, centreY, maxWidth, maxHeight]. */
const FRAME = {
  front: [500, 615, 720, 690],
  angled: [500, 615, 700, 670],
  detail: [500, 600, 1240, 1180],
  model: [500, 632, 470, 430],
};

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 1250 } });

let fitted = 0;
for (const dir of DIRS) {
  for (const file of readdirSync(resolve(ROOT, dir)).filter((f) => f.endsWith('.svg'))) {
    const abs = join(ROOT, dir, file);
    await page.goto(pathToFileURL(abs).href);

    const box = await page.evaluate(() => {
      const b = document.getElementById('piece').getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });

    const view = /-(front|angled|detail|model)\.svg$/.exec(file)?.[1] || 'front';
    const [cx, cy, maxW, maxH] = FRAME[view];
    const k = Math.min(maxW / box.w, maxH / box.h);
    const tx = cx - k * (box.x + box.w / 2);
    const ty = cy - k * (box.y + box.h / 2);

    const round = (v) => Math.round(v * 1000) / 1000;
    const transform = `translate(${round(tx)} ${round(ty)}) scale(${round(k)})`;

    // Drop the contact shadow just under the fitted silhouette.
    const shadowY = Math.round(ty + k * (box.y + box.h) + 46);
    const shadowRx = Math.round(Math.min(300, (k * box.w) / 2.35));

    let svg = readFileSync(abs, 'utf8')
      .replace('<g id="fit">', `<g id="fit" transform="${transform}">`)
      .replace(
        /<ellipse id="contact"[^/]*\/>/,
        `<ellipse id="contact" cx="500" cy="${Math.min(shadowY, 1150)}" rx="${shadowRx}" ry="${Math.max(
          16,
          Math.round(shadowRx / 9)
        )}" fill="#000" opacity=".4" filter="url(#soft)"/>`
      );

    // Social tiles crop square; the fit maths above assumed the 4:5 frame.
    if (dir.endsWith('social')) svg = svg.replace('viewBox="0 0 1000 1250"', 'viewBox="60 190 880 880"');

    writeFileSync(abs, svg);
    fitted++;
  }
}

await browser.close();
console.log(`Fitted ${fitted} renders to the shared safe area.`);
