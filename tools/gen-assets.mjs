/**
 * Procedural art direction pass for Lotus Gold Jewellery.
 *
 * The client's photography lives on Instagram and varies wildly in crop,
 * white balance and background. Until that archive is re-shot / re-cropped,
 * every product ships with a generated SVG rendering that follows one
 * consistent art direction: 4:5 portrait, deep-teal vignette, gold key light
 * from the upper left. Swapping in real photography later is a data change
 * (`assets/js/data.js`), not a layout change.
 *
 *   node tools/gen-assets.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1000;
const H = 1250;

/* ---------------------------------------------------------------- utils */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const n = (v) => Math.round(v * 100) / 100;

function write(relPath, contents) {
  const abs = resolve(ROOT, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, contents.replace(/\n\s*\n/g, '\n'));
}

/* --------------------------------------------------------------- palette */

const STONES = {
  ruby: ['#FFD3DC', '#D64663', '#7A1330'],
  emerald: ['#D6FFE9', '#2E9E77', '#0C4A38'],
  sapphire: ['#D8E6FF', '#4A6FC4', '#152C63'],
  pearl: ['#FFFFFF', '#F0E8DA', '#B8A98F'],
  topaz: ['#FFF3CF', '#E2B84C', '#8A6415'],
  amethyst: ['#EEDCFF', '#8C63C4', '#3E2263'],
  onyx: ['#8A93A0', '#2A3038', '#0A0D11'],
};

/* ------------------------------------------------------------------ defs */

function defs(seed, stone) {
  const [sLight, sMid, sDark] = STONES[stone] || STONES.topaz;
  return `
<defs>
  <radialGradient id="bg" cx="42%" cy="34%" r="82%">
    <stop offset="0" stop-color="#12403A"/>
    <stop offset="52%" stop-color="#0A2A26"/>
    <stop offset="100%" stop-color="#04120F"/>
  </radialGradient>
  <radialGradient id="bloom" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#E8C766" stop-opacity=".34"/>
    <stop offset="55%" stop-color="#C9A227" stop-opacity=".10"/>
    <stop offset="100%" stop-color="#C9A227" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="gold" x1="8%" y1="0%" x2="92%" y2="100%">
    <stop offset="0" stop-color="#7E6119"/>
    <stop offset="18%" stop-color="#E8C766"/>
    <stop offset="34%" stop-color="#FBF1CF"/>
    <stop offset="50%" stop-color="#C9A227"/>
    <stop offset="68%" stop-color="#F3DFA0"/>
    <stop offset="84%" stop-color="#A67C1E"/>
    <stop offset="100%" stop-color="#6E5416"/>
  </linearGradient>
  <linearGradient id="goldSoft" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0" stop-color="#C9A227"/>
    <stop offset="45%" stop-color="#F0DC9E"/>
    <stop offset="100%" stop-color="#8A6D1F"/>
  </linearGradient>
  <radialGradient id="stone" cx="36%" cy="30%" r="72%">
    <stop offset="0" stop-color="${sLight}"/>
    <stop offset="46%" stop-color="${sMid}"/>
    <stop offset="100%" stop-color="${sDark}"/>
  </radialGradient>
  <linearGradient id="sheen" x1="0%" y1="0%" x2="100%" y2="0%">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/>
    <stop offset="50%" stop-color="#fff" stop-opacity=".55"/>
    <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
    <feGaussianBlur stdDeviation="12"/>
  </filter>
  <filter id="cast" x="-40%" y="-40%" width="180%" height="180%">
    <feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000" flood-opacity=".45"/>
  </filter>
</defs>`;
}

function backdrop(rand) {
  let sparkle = '';
  for (let i = 0; i < 26; i++) {
    const x = n(rand() * W);
    const y = n(rand() * H);
    const r = n(1 + rand() * 2.6);
    const o = n(0.12 + rand() * 0.4);
    sparkle += `<circle cx="${x}" cy="${y}" r="${r}" fill="#F3DFA0" opacity="${o}"/>`;
  }
  // #contact is repositioned against the measured piece bounds by tools/fit-assets.mjs.
  return `<rect width="${W}" height="${H}" fill="url(#bg)"/>
<ellipse cx="500" cy="600" rx="420" ry="420" fill="url(#bloom)"/>
${sparkle}
<ellipse id="contact" cx="500" cy="1075" rx="230" ry="26" fill="#000" opacity=".38" filter="url(#soft)"/>`;
}

/** Four-point sparkle used as the shared specular accent. */
function star(x, y, s, o = 0.9) {
  return `<path d="M${x} ${y - s}Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y}Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s}Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y}Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z" fill="#FFF8E2" opacity="${o}"/>`;
}

/* ------------------------------------------------------------- silhouettes */

/** Rings: band + crown + centre stone, optional shoulder accents. */
function ring(rand, style) {
  const cx = 500;
  const cy = 640;
  const R = 250;
  const band = style === 'broad' ? 46 : style === 'fine' ? 20 : 32;
  let out = `<g filter="url(#cast)">`;
  out += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="url(#gold)" stroke-width="${band}"/>`;
  out += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#FFF6DC" stroke-width="${n(band * 0.16)}" opacity=".5" stroke-dasharray="120 900" stroke-dashoffset="180"/>`;

  if (style === 'broad') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      out += `<circle cx="${n(cx + Math.cos(a) * R)}" cy="${n(cy + Math.sin(a) * R)}" r="5" fill="#FFF3CE" opacity=".55"/>`;
    }
  }

  // Crown
  const ty = cy - R;
  out += `<path d="M${cx - 96} ${ty + 8}Q${cx} ${ty - 34} ${cx + 96} ${ty + 8}L${cx + 62} ${ty + 40}L${cx - 62} ${ty + 40}Z" fill="url(#goldSoft)"/>`;
  const sr = style === 'fine' ? 52 : 74;
  out += `<circle cx="${cx}" cy="${ty - 22}" r="${sr + 14}" fill="url(#goldSoft)"/>`;
  out += `<circle cx="${cx}" cy="${ty - 22}" r="${sr}" fill="url(#stone)"/>`;
  out += `<ellipse cx="${cx - sr * 0.3}" cy="${ty - 22 - sr * 0.35}" rx="${n(sr * 0.34)}" ry="${n(sr * 0.22)}" fill="#fff" opacity=".55" transform="rotate(-28 ${cx - sr * 0.3} ${ty - 22 - sr * 0.35})"/>`;

  // Prongs
  for (const a of [-140, -40, 140, 40]) {
    const r = (a * Math.PI) / 180;
    out += `<circle cx="${n(cx + Math.cos(r) * (sr + 6))}" cy="${n(ty - 22 + Math.sin(r) * (sr + 6))}" r="11" fill="url(#gold)"/>`;
  }

  if (style !== 'fine') {
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 3; i++) {
        const a = side * (0.34 + i * 0.2) - Math.PI / 2;
        out += `<circle cx="${n(cx + Math.cos(a) * R)}" cy="${n(cy + Math.sin(a) * R)}" r="${n(15 - i * 2.5)}" fill="url(#stone)" stroke="#E8C766" stroke-width="3"/>`;
      }
    }
  }
  out += `</g>`;
  out += star(cx + 88, ty - 76, 34) + star(cx - 176, cy + 92, 20, 0.6);
  return out;
}

/** Earrings: mirrored pair, jhumka / chandbali / stud silhouettes. */
function earrings(rand, style, view) {
  const build = (cx) => {
    let g = `<g filter="url(#cast)">`;
    const topY = 300;
    g += `<circle cx="${cx}" cy="${topY}" r="30" fill="url(#goldSoft)"/>`;
    g += `<circle cx="${cx}" cy="${topY}" r="16" fill="url(#stone)"/>`;

    if (style === 'stud') {
      g += `<circle cx="${cx}" cy="${topY + 130}" r="86" fill="none" stroke="url(#gold)" stroke-width="20"/>`;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g += `<circle cx="${n(cx + Math.cos(a) * 86)}" cy="${n(topY + 130 + Math.sin(a) * 86)}" r="12" fill="url(#stone)" stroke="#E8C766" stroke-width="3"/>`;
      }
      g += `</g>`;
      return g;
    }

    g += `<path d="M${cx} ${topY + 26}L${cx} ${topY + 92}" stroke="url(#gold)" stroke-width="9"/>`;

    if (style === 'chandbali') {
      g += `<path d="M${cx - 150} ${topY + 150}A150 150 0 0 0 ${cx + 150} ${topY + 150}A150 108 0 0 1 ${cx - 150} ${topY + 150}Z" fill="url(#gold)"/>`;
      g += `<path d="M${cx - 104} ${topY + 152}A104 104 0 0 0 ${cx + 104} ${topY + 152}" fill="none" stroke="#FFF3CE" stroke-width="5" opacity=".5"/>`;
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7;
        const x = n(cx - 132 + t * 264);
        const y = n(topY + 150 + Math.sin(t * Math.PI) * 62);
        g += `<circle cx="${x}" cy="${y}" r="16" fill="url(#stone)" stroke="#E8C766" stroke-width="4"/>`;
      }
    } else {
      // jhumka dome + bell
      g += `<path d="M${cx - 128} ${topY + 250}A128 128 0 0 1 ${cx + 128} ${topY + 250}Z" fill="url(#gold)"/>`;
      g += `<ellipse cx="${cx}" cy="${topY + 250}" rx="128" ry="22" fill="#B78E22"/>`;
      g += `<path d="M${cx - 60} ${topY + 132}A60 60 0 0 1 ${cx + 60} ${topY + 132}Z" fill="url(#goldSoft)"/>`;
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const x = n(cx - 108 + t * 216);
        const y = n(topY + 250 - Math.abs(t - 0.5) * 34);
        g += `<path d="M${x} ${y}L${x} ${y + 34}" stroke="url(#gold)" stroke-width="5"/>`;
        g += `<circle cx="${x}" cy="${n(y + 46)}" r="15" fill="url(#stone)" stroke="#E8C766" stroke-width="4"/>`;
      }
    }
    g += `</g>`;
    return g;
  };
  // A macro crop of a pair frames the gap between them — show one instead.
  if (view === 'detail') return build(500) + star(660, 300, 26);
  return build(320) + build(680) + star(500, 260, 30) + star(760, 700, 18, 0.55);
}

/** Neck pieces: chain arc with graduated drops + centre pendant. */
function necklace(rand, style) {
  const cx = 500;
  const top = 330;
  const rx = 285;
  const ry = 250;
  let out = `<g filter="url(#cast)">`;
  const arc = `M${cx - rx} ${top}Q${cx} ${top + ry * 1.62} ${cx + rx} ${top}`;
  out += `<path d="${arc}" fill="none" stroke="url(#gold)" stroke-width="${style === 'choker' ? 26 : 14}"/>`;
  out += `<path d="${arc}" fill="none" stroke="#FFF6DC" stroke-width="3" opacity=".45"/>`;

  const drops = style === 'choker' ? 0 : 11;
  for (let i = 0; i < drops; i++) {
    const t = (i + 1) / (drops + 1);
    const x = n(cx - rx + t * rx * 2);
    const y = n(top + 2 * (1 - t) * t * ry * 1.62);
    const scale = 1 - Math.abs(t - 0.5) * 1.3;
    out += `<path d="M${x} ${y}L${x} ${n(y + 26 + scale * 34)}" stroke="url(#gold)" stroke-width="5"/>`;
    out += `<circle cx="${x}" cy="${n(y + 40 + scale * 44)}" r="${n(9 + scale * 12)}" fill="url(#stone)" stroke="#E8C766" stroke-width="4"/>`;
  }

  if (style === 'choker') {
    for (let i = 0; i < 15; i++) {
      const t = (i + 0.5) / 15;
      const x = n(cx - rx + t * rx * 2);
      const y = n(top + 2 * (1 - t) * t * ry * 1.62);
      out += `<circle cx="${x}" cy="${y}" r="14" fill="url(#stone)" stroke="#E8C766" stroke-width="4"/>`;
    }
  }

  // Pendant
  const py = top + ry * 1.62 * 0.5 + 96;
  out += `<path d="M${cx} ${py - 74}L${cx + 66} ${py}L${cx} ${py + 96}L${cx - 66} ${py}Z" fill="url(#gold)"/>`;
  out += `<path d="M${cx} ${py - 44}L${cx + 40} ${py}L${cx} ${py + 60}L${cx - 40} ${py}Z" fill="url(#stone)"/>`;
  out += `<circle cx="${cx}" cy="${n(py + 118)}" r="16" fill="url(#goldSoft)"/>`;
  out += `</g>`;
  out += star(cx, py - 96, 30) + star(cx - 240, top + 60, 18, 0.6);
  return out;
}

/** Bangles / bracelets: stacked hoops with motif work. */
function bangle(rand, style) {
  const cx = 500;
  const cy = 640;
  let out = `<g filter="url(#cast)">`;
  const rings = style === 'stack' ? 3 : 1;
  for (let k = 0; k < rings; k++) {
    const R = 250 - k * 46;
    const w = style === 'stack' ? 22 : 54;
    out += `<ellipse cx="${cx}" cy="${n(cy + k * 12)}" rx="${R}" ry="${n(R * 0.94)}" fill="none" stroke="url(#gold)" stroke-width="${w}"/>`;
    if (style !== 'stack') {
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        out += `<circle cx="${n(cx + Math.cos(a) * R)}" cy="${n(cy + Math.sin(a) * R * 0.94)}" r="13" fill="url(#stone)" stroke="#E8C766" stroke-width="3"/>`;
      }
    }
    out += `<ellipse cx="${cx}" cy="${n(cy + k * 12)}" rx="${R}" ry="${n(R * 0.94)}" fill="none" stroke="#FFF6DC" stroke-width="4" opacity=".45" stroke-dasharray="90 700" stroke-dashoffset="140"/>`;
  }
  out += `</g>`;
  out += star(cx + 200, cy - 190, 30) + star(cx - 190, cy + 170, 18, 0.6);
  return out;
}

const SHAPES = { ring, earrings, necklace, bangle };

/* ------------------------------------------------------------ compositions */

/**
 * `view` drives the crop so a gallery reads like a real shoot:
 * front (packshot), angled (three-quarter), detail (macro crop), model (on-hand).
 */
function productSvg({ handle, shape, style, stone, view }) {
  const rand = mulberry32(hash(handle + view));
  const body = SHAPES[shape](rand, style, view);
  // Only rotation lives here — scale and centring are resolved from the real
  // rendered bounds in the fit pass, so every crop lands identically.
  const spin = view === 'angled' ? `rotate(-13 500 640)` : '';
  const extra =
    view === 'model'
      ? `<g opacity=".9">
      <path d="M212 1250C212 1002 330 868 500 868s288 134 288 382Z" fill="#1B4A42" opacity=".6"/>
      <ellipse cx="500" cy="872" rx="152" ry="54" fill="#20554C" opacity=".55"/>
      <path d="M348 1250c0-150 68-250 152-250s152 100 152 250Z" fill="#0E3A33" opacity=".5"/>
    </g>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" data-view="${view}">
${defs(hash(handle), stone)}
${backdrop(rand)}
${extra}
<g id="fit"><g id="piece" transform="${spin}">${body}</g></g>
</svg>`;
}

/* ------------------------------------------------------------------ brand */

function lotusMark({ size = 512, badge = true } = {}) {
  const petals = [];
  // Centre petal, then symmetric pairs fanning outward.
  petals.push(`<path d="M256 128C286 176 300 216 300 250c0 34-20 60-44 74-24-14-44-40-44-74 0-34 14-74 44-122Z" fill="url(#lg)"/>`);
  for (const [dx, rot, sc] of [[-1, -34, 0.92], [1, 34, 0.92], [-1, -62, 0.78], [1, 62, 0.78]]) {
    petals.push(
      `<path d="M256 150C282 194 294 230 294 260c0 30-18 53-38 65-20-12-38-35-38-65 0-30 12-66 38-110Z" fill="url(#lg)" opacity="${sc > 0.8 ? 0.92 : 0.78}" transform="rotate(${rot} 256 324) translate(${dx * 2} 0)"/>`
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}" role="img">
<defs>
  <linearGradient id="lg" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0" stop-color="#F3DFA0"/><stop offset="50%" stop-color="#C9A227"/><stop offset="100%" stop-color="#8A6D1F"/>
  </linearGradient>
</defs>
${badge ? '<circle cx="256" cy="256" r="248" fill="#0B2F2A"/><circle cx="256" cy="256" r="236" fill="none" stroke="url(#lg)" stroke-width="4" opacity=".6"/>' : ''}
<g transform="translate(0 -18)">${petals.join('')}</g>
<path d="M148 350c34 42 76 62 108 62s74-20 108-62c-30 62-72 92-108 92s-78-30-108-92Z" fill="url(#lg)"/>
<path d="M120 330c26 10 44 26 56 46-30-2-50-18-56-46Z" fill="url(#lg)" opacity=".8"/>
<path d="M392 330c-26 10-44 26-56 46 30-2 50-18 56-46Z" fill="url(#lg)" opacity=".8"/>
</svg>`;
}

function storefront(name, seed) {
  const rand = mulberry32(hash(seed));
  let lights = '';
  for (let i = 0; i < 40; i++) {
    lights += `<circle cx="${n(rand() * 1600)}" cy="${n(rand() * 900)}" r="${n(1 + rand() * 2)}" fill="#F3DFA0" opacity="${n(0.15 + rand() * 0.4)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" role="img">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A2A26"/><stop offset="100%" stop-color="#04120F"/></linearGradient>
  <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3DFA0"/><stop offset="55%" stop-color="#C9A227"/><stop offset="100%" stop-color="#8A6D1F"/></linearGradient>
  <linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8C766" stop-opacity=".85"/><stop offset="100%" stop-color="#C9A227" stop-opacity=".25"/></linearGradient>
</defs>
<rect width="1600" height="900" fill="url(#sky)"/>${lights}
<rect x="120" y="150" width="1360" height="700" fill="#0E3A33"/>
<rect x="120" y="150" width="1360" height="120" fill="#6E1B24"/>
<rect x="120" y="262" width="1360" height="8" fill="url(#g2)" opacity=".7"/>
<text x="800" y="228" text-anchor="middle" font-family="Georgia,serif" font-size="62" letter-spacing="10" fill="#F3DFA0">${name}</text>
<g>
  <rect x="190" y="330" width="520" height="430" rx="8" fill="url(#win)" opacity=".5"/>
  <rect x="890" y="330" width="520" height="430" rx="8" fill="url(#win)" opacity=".5"/>
  <rect x="740" y="400" width="120" height="360" rx="6" fill="#0B2F2A" stroke="url(#g2)" stroke-width="4"/>
</g>
<g stroke="url(#g2)" stroke-width="3" fill="none" opacity=".8">
  <rect x="190" y="330" width="520" height="430" rx="8"/><rect x="890" y="330" width="520" height="430" rx="8"/>
  <path d="M190 470h520M190 610h520M890 470h520M890 610h520"/>
</g>
<rect x="0" y="850" width="1600" height="50" fill="#04120F"/>
</svg>`;
}

/* ---------------------------------------------------------------- catalog */

const PRODUCTS = [
  ['solitaire-halo-ring', 'ring', 'classic', 'sapphire'],
  ['meenakari-band-ring', 'ring', 'broad', 'emerald'],
  ['padma-stacking-ring', 'ring', 'fine', 'pearl'],
  ['rajwadi-crown-ring', 'ring', 'classic', 'ruby'],
  ['navratna-cocktail-ring', 'ring', 'broad', 'amethyst'],
  ['minimal-band-ring', 'ring', 'fine', 'topaz'],
  ['obsidian-signet-ring', 'ring', 'broad', 'onyx'],
  ['dewdrop-promise-ring', 'ring', 'classic', 'pearl'],

  ['jaipur-jhumka', 'earrings', 'jhumka', 'ruby'],
  ['chandbali-heritage', 'earrings', 'chandbali', 'emerald'],
  ['pearl-drop-jhumka', 'earrings', 'jhumka', 'pearl'],
  ['kundan-chandbali', 'earrings', 'chandbali', 'topaz'],
  ['halo-hoop-studs', 'earrings', 'stud', 'sapphire'],
  ['temple-bell-jhumka', 'earrings', 'jhumka', 'topaz'],
  ['midnight-hoop', 'earrings', 'stud', 'onyx'],
  ['lotus-petal-drops', 'earrings', 'chandbali', 'amethyst'],

  ['rani-haar-layered', 'necklace', 'drape', 'ruby'],
  ['kundan-choker', 'necklace', 'choker', 'emerald'],
  ['pearl-cascade-set', 'necklace', 'drape', 'pearl'],
  ['temple-coin-mala', 'necklace', 'drape', 'topaz'],
  ['everyday-pendant-chain', 'necklace', 'choker', 'sapphire'],
  ['bridal-collar-set', 'necklace', 'choker', 'ruby'],

  ['antique-kada-bangle', 'bangle', 'solid', 'emerald'],
  ['stacked-thread-bangles', 'bangle', 'stack', 'topaz'],
];

const NAMES = {
  'solitaire-halo-ring': 'Solitaire Halo Ring',
  'meenakari-band-ring': 'Meenakari Broad Band Ring',
  'padma-stacking-ring': 'Padma Stacking Ring',
  'rajwadi-crown-ring': 'Rajwadi Crown Ring',
  'navratna-cocktail-ring': 'Navratna Cocktail Ring',
  'minimal-band-ring': 'Everyday Minimal Band',
  'obsidian-signet-ring': 'Obsidian Signet Ring',
  'dewdrop-promise-ring': 'Dewdrop Promise Ring',
  'jaipur-jhumka': 'Jaipur Jhumka',
  'chandbali-heritage': 'Chandbali Heritage Earrings',
  'pearl-drop-jhumka': 'Pearl Drop Jhumka',
  'kundan-chandbali': 'Kundan Chandbali',
  'halo-hoop-studs': 'Halo Hoop Studs',
  'temple-bell-jhumka': 'Temple Bell Jhumka',
  'midnight-hoop': 'Midnight Hoop Earrings',
  'lotus-petal-drops': 'Lotus Petal Drops',
  'rani-haar-layered': 'Rani Haar Layered Set',
  'kundan-choker': 'Kundan Choker',
  'pearl-cascade-set': 'Pearl Cascade Necklace Set',
  'temple-coin-mala': 'Temple Coin Mala',
  'everyday-pendant-chain': 'Everyday Pendant Chain',
  'bridal-collar-set': 'Bridal Collar Set',
  'antique-kada-bangle': 'Antique Kada Bangle',
  'stacked-thread-bangles': 'Stacked Thread Bangles',
};

const VIEWS = ['front', 'angled', 'detail', 'model'];

/* ------------------------------------------------------------------- run */

let count = 0;
for (const [handle, shape, style, stone] of PRODUCTS) {
  for (const view of VIEWS) {
    write(`assets/img/products/${handle}-${view}.svg`, productSvg({ handle, shape, style, stone, view }));
    count++;
  }
}

write('assets/img/brand/lotus-mark.svg', lotusMark({ size: 512, badge: true }));
write('assets/img/brand/lotus-mark-plain.svg', lotusMark({ size: 512, badge: false }));
write('assets/img/store/sagwara.svg', storefront('SAGWARA', 'sagwara-store'));
write('assets/img/store/banswara.svg', storefront('BANSWARA', 'banswara-store'));

// Instagram grid tiles reuse product art at square crop.
const SOCIAL = ['jaipur-jhumka', 'rani-haar-layered', 'solitaire-halo-ring', 'kundan-choker', 'antique-kada-bangle', 'chandbali-heritage'];
SOCIAL.forEach((handle, i) => {
  const meta = PRODUCTS.find((p) => p[0] === handle);
  const svg = productSvg({ handle, shape: meta[1], style: meta[2], stone: meta[3], view: i % 2 ? 'model' : 'angled' });
  write(`assets/img/social/tile-${i + 1}.svg`, svg.replace(`viewBox="0 0 ${W} ${H}"`, `viewBox="0 125 ${W} ${W}"`));
});

console.log(`Generated ${count} product renders + brand/store/social assets.`);
console.log(JSON.stringify(Object.keys(NAMES).length) + ' catalog handles.');
