/**
 * Static page assembler.
 *
 * Pages live in src/pages, shared chrome in src/partials, and the document
 * shell in src/layout.html. Output is plain HTML at the repo root so the site
 * opens straight off the filesystem — no server, no bundler.
 *
 * The partial boundaries are drawn where Shopify's will be: each src/partials
 * file becomes a snippet or section when this moves onto the platform.
 *
 *   node tools/build.mjs [--watch]
 */

import { readFileSync, writeFileSync, readdirSync, watch, existsSync } from 'node:fs';
import { resolve, dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const PARTIALS = join(SRC, 'partials');
const PAGES = join(SRC, 'pages');

const read = (p) => readFileSync(p, 'utf8');

/** Leading `<!--@ { ... } -->` block carries the page's metadata. */
function parseMeta(src) {
  const m = /^\s*<!--@([\s\S]*?)-->/.exec(src);
  if (!m) return [{}, src];
  return [JSON.parse(m[1]), src.slice(m[0].length)];
}

function expand(tpl, vars, depth) {
  if (depth > 12) throw new Error('partial recursion too deep');
  return tpl
    .replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
      const file = join(PARTIALS, name + '.html');
      if (!existsSync(file)) throw new Error(`missing partial: ${name}`);
      return expand(read(file), vars, depth + 1);
    })
    .replace(/\{\{\s*([\w-]+)\s*\}\}/g, (whole, key) => (key in vars ? String(vars[key]) : whole));
}

function build() {
  const layout = read(join(SRC, 'layout.html'));
  const pages = readdirSync(PAGES).filter((f) => f.endsWith('.html'));
  const built = [];

  for (const file of pages) {
    const [meta, body] = parseMeta(read(join(PAGES, file)));
    const vars = {
      title: 'Lotus Gold Jewellery',
      desc: '',
      bodyClass: '',
      headerClass: 'header--solid',
      pageScript: '',
      ogImage: 'assets/img/products/solitaire-halo-ring-front.svg',
      ...meta,
    };
    // Body first: a page can itself pull in partials.
    vars.content = expand(body, vars, 0);
    // pageScript takes one filename or several; order is load order.
    vars.scriptTag = []
      .concat(vars.pageScript || [])
      .filter(Boolean)
      .map((s) => `<script src="assets/js/${s}"></script>`)
      .join('\n');

    const html = expand(layout, vars, 0);
    const leftover = html.match(/\{\{[^}]+\}\}/g);
    if (leftover) console.warn(`  ! ${file}: unresolved ${[...new Set(leftover)].join(', ')}`);

    writeFileSync(join(ROOT, basename(file)), html);
    built.push(basename(file));
  }

  console.log(`Built ${built.length} pages: ${built.join(', ')}`);
}

build();

if (process.argv.includes('--watch')) {
  console.log('Watching src/ …');
  let timer;
  for (const dir of [SRC, PARTIALS, PAGES]) {
    watch(dir, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          build();
        } catch (e) {
          console.error(e.message);
        }
      }, 60);
    });
  }
}
