/**
 * The build step, reported first in every run. It is not a browser check: the runner calls {@link runBuild}
 * before the browser starts.
 */
import { spawn } from 'node:child_process';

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

/**
 * Definition of the build step.
 *
 * @type {{id: string, title: string}}
 */
export default {
  id: 'build',
  title: 'The project builds with npm run build',
};
