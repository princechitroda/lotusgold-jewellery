/**
 * Minimal static file server, shared by the QA and screenshot tools.
 *
 * Needed because the site self-hosts its fonts: Chrome refuses to load a font
 * from a `file://` page (null origin), so anything that captures the real
 * typography has to go over HTTP.
 *
 * Also runnable directly:  node tools/serve.mjs [port]
 */

import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, join, extname, normalize } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

/**
 * @param {string} root directory to serve
 * @param {number} [port] 0 picks a free port
 * @returns {Promise<{origin: string, close: () => Promise<void>}>}
 */
export function startServer(root, port = 0) {
  const base = resolve(root);

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';

    // Contain the served path inside `base`, so a crafted ../ can't escape it.
    const target = join(base, normalize(path).replace(/^(\.\.[/\\])+/, ''));
    if (!target.startsWith(base)) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    let stat;
    try {
      stat = statSync(target);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    if (stat.isDirectory()) {
      res.writeHead(404).end('Not found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': TYPES[extname(target)] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
    });
    createReadStream(target).pipe(res);
  });

  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () =>
      ok({
        origin: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((done) => server.close(done)),
      })
    );
  });
}

// Direct invocation: serve the repo root and stay up.
if (import.meta.url === `file://${process.argv[1]}`) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { origin } = await startServer(root, Number(process.argv[2]) || 4173);
  console.log(`Lotus Gold — serving ${root}\n  ${origin}`);
}
