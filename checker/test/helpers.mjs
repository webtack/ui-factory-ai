import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CHECKER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Path of a fixture page of a component (`button` unless given). */
export const fixture = (name, component = 'button') => path.join(CHECKER_DIR, 'components', component, 'fixtures', name);

/** Creates an empty temporary directory. */
export const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'checker-test-'));

/**
 * Runs the checker CLI and reads the report it wrote.
 *
 * @param {string[]} args CLI arguments (`--out` is added when missing).
 * @returns {{status: number, stdout: string, report: any, outDir: string}}
 */
export function runChecker(args) {
  const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : tmpDir();
  const full = args.includes('--out') ? args : [...args, '--out', outDir];
  const result = spawnSync('node', [path.join(CHECKER_DIR, 'run.mjs'), ...full], { encoding: 'utf8' });
  const jsonPath = path.join(outDir, 'report.json');
  const report = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, 'utf8')) : null;
  return { status: result.status, stdout: result.stdout + result.stderr, report, outDir };
}

/** Runs a fixture as both target and prebuilt dist. */
export const runFixture = (name, extra = []) => runChecker(['--target', fixture(name), '--dist', fixture(name), ...extra]);

/** Map of check id to status. */
export const statuses = (report) => Object.fromEntries(report.checks.map((c) => [c.id, c.status]));
