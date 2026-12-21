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

/**
 * Runs `good-button` rendering the ordered params: the page is copied to a temporary
 * directory with a `params.json` of concrete values, and the same params are passed to
 * the checker with `--params`.
 *
 * @param {Record<string, string>} params Ordered params as palette and size ids, e.g. `{ size: 'xl' }`.
 * @param {string[]} [extra] More CLI arguments.
 * @example
 * runGoodWithParams({ text: 'Pay', background: 'red', size: 'xl' });
 */
export function runGoodWithParams(params, extra = []) {
  const meta = JSON.parse(fs.readFileSync(path.join(CHECKER_DIR, 'components', 'button', 'component.json'), 'utf8'));
  const eff = Object.fromEntries(Object.entries(meta.params).map(([k, p]) => [k, params[k] ?? p.default]));
  const color = (id) => meta.palettes.colors.find((c) => c.id === id).value;
  const dir = tmpDir();
  fs.cpSync(fixture('good-button'), dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'params.json'),
    JSON.stringify({ text: eff.text, background: color(eff.background), color: color(eff.color), fontSize: meta.sizes.find((z) => z.id === eff.size).fontSize }),
  );
  return runChecker(['--target', dir, '--dist', dir, '--params', JSON.stringify(params), ...extra]);
}
