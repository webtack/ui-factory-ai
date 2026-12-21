import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/**
 * Serves a directory over HTTP on a random free port (127.0.0.1 only).
 * `/` resolves to `index.html`; paths outside the directory are rejected.
 *
 * @param {string} dir Directory with the static output.
 * @returns {Promise<{url: string, close: () => Promise<void>}>}
 * @example
 * const { url, close } = await serveDirectory('dist');
 * await fetch(url); // the contents of dist/index.html
 * await close();
 */
export async function serveDirectory(dir) {
  const root = path.resolve(dir);
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = path.join(root, pathname);
      if (file !== root && !file.startsWith(root + path.sep)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const body = await fs.readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise((resolve) => (server.closeAllConnections(), server.close(() => resolve()))),
  };
}

/**
 * Runs `npm run build` in the target project.
 *
 * Never rejects for a failing build: the exit code and the tail of the output
 * are returned so the caller can report the `build` check as failed.
 *
 * @param {string} targetDir Project directory.
 * @returns {Promise<{ok: boolean, code: number|null, output: string}>}
 * @throws {Error} When npm cannot be started at all (environment error).
 * @example
 * const { ok, output } = await runBuild('.');
 */
export function runBuild(targetDir) {
  return new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', 'build'], { cwd: targetDir, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const collect = (chunk) => (output = (output + chunk).slice(-4000));
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', reject);
    child.on('close', (code) => resolve({ ok: code === 0, code, output }));
  });
}
