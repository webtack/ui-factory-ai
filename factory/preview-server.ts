import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import type { FactoryConfig } from './config.ts';
import type { FactoryController } from './controller.ts';
import { latestPreviewDir } from './core/preview.ts';
import { serveStatic } from './static.ts';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Creates the read-only preview server: it serves the demo build of the newest attempt of a run at
 * `/<run-id>/`. It runs on its own loopback port, so the panel embeds it in a sandboxed iframe and
 * previewed code can never share an origin with the panel or the controller API.
 *
 * @example
 * const preview = createPreviewServer(controller, config);
 * await new Promise((r) => preview.listen(config.previewPort, config.host, r));
 */
export function createPreviewServer(controller: FactoryController, config: FactoryConfig): Server {
  // The iframe is sandboxed without `allow-same-origin`, so the page has an opaque origin. Vite marks its module
  // script and stylesheet `crossorigin`, and the browser then fetches them in CORS mode: without
  // `access-control-allow-origin` they are blocked and the page stays empty. The content is read-only build output
  // on loopback, so allowing any origin to read it exposes nothing new.
  const csp = {
    'content-security-policy': "sandbox allow-scripts; default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
    'access-control-allow-origin': '*',
  };
  return createServer((req, res) => {
    const deny = (status: number, message: string): void => {
      res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(message + '\n');
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return deny(405, 'Method not allowed');
    try {
      const hostname = new URL(`http://${req.headers.host ?? ''}`).hostname;
      if (!LOOPBACK.has(hostname) && !LOOPBACK.has(`[${hostname}]`)) return deny(403, 'Host must be a loopback address');
    } catch {
      return deny(403, 'Host must be a loopback address');
    }
    const url = new URL(req.url ?? '/', 'http://localhost');
    const match = /^\/(run-[A-Za-z0-9-]+)(\/.*)?$/.exec(url.pathname);
    if (!match || !controller.store.has(match[1])) return deny(404, 'No such run');
    const run = controller.store.read(match[1]);
    const dir = latestPreviewDir(controller.store.dir(run.id), run.attempts.map((a) => a.number));
    if (!dir) return deny(404, 'No preview yet: it appears after the first build.');
    if (!match[2]) {
      res.writeHead(302, { location: `/${run.id}/` });
      return void res.end();
    }
    if (match[2] === '/') {
      // Vite writes root-absolute asset URLs; make them relative so the page works under /<run-id>/.
      const html = readFileSync(join(dir, 'index.html'), 'utf8').replace(/(src|href)="\//g, '$1="./');
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...csp });
      return void res.end(html);
    }
    if (!serveStatic(res, dir, match[2], false, csp)) deny(404, 'Not found');
  });
}
