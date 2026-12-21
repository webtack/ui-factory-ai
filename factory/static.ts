import { existsSync, readFileSync, statSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Serves one file from `root` read-only. The request path is resolved inside `root`; anything that
 * escapes it (`..`, encoded separators) is refused.
 *
 * @param spaFallback when true, a path without a file extension that matches no file serves `index.html`.
 * @param headers extra response headers (for example a Content-Security-Policy).
 * @returns false when nothing was served (the caller sends its own 404).
 * @example
 * serveStatic(res, 'panel/dist', '/assets/app.js', true);
 */
export function serveStatic(res: ServerResponse, root: string, urlPath: string, spaFallback: boolean, headers: Record<string, string> = {}): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return false;
  }
  if (decoded.includes('\0')) return false;
  const base = resolve(root);
  let file = resolve(join(base, normalize(decoded === '/' ? '/index.html' : decoded)));
  if (file !== base && !file.startsWith(base + sep)) return false;
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && spaFallback && !extname(decoded)) file = join(base, 'index.html');
  if (!existsSync(file) || !statSync(file).isFile()) return false;
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(readFileSync(file));
  return true;
}
