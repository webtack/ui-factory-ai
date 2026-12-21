import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/** Statement of what the automated checks do not prove; included in every report. */
export const LIMITS_STATEMENT =
  'Automated checks, including axe-core, cover only a subset of accessibility problems and do not prove ' +
  'full accessibility. Checks were run in Chromium only. A check marked not-run was not executed and is ' +
  'not a pass. Passing checks mean "awaiting human acceptance", never "published".';

/** Added to the limits when a run checked params: what the contrast check does and does not cover. */
export const PARAMS_LIMIT_STATEMENT =
  'The parameter and contrast checks cover the rendered text, colour pair and font size of one button ' +
  'on the demo page; they do not prove full accessibility.';

/**
 * Reads the commit under verification.
 *
 * @param {string} dir Target directory.
 * @returns {{sha: string|null, dirty: boolean|null}} `null` values when `dir` is not in a git work tree.
 */
export function readGitState(dir) {
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    return { sha: git('rev-parse', 'HEAD').trim(), dirty: git('status', '--porcelain').trim().length > 0 };
  } catch {
    return { sha: null, dirty: null };
  }
}

/**
 * Maps the check results to the overall verdict and exit code.
 *
 * @param {{status: string}[]} checks
 * @param {boolean} environmentError
 * @returns {{verdict: 'passed'|'failed'|'error', exitCode: 0|1|2}}
 */
export function decide(checks, environmentError) {
  if (environmentError) return { verdict: 'error', exitCode: 2 };
  if (checks.some((c) => c.status === 'failed')) return { verdict: 'failed', exitCode: 1 };
  return { verdict: 'passed', exitCode: 0 };
}

/**
 * Renders the human-readable report.
 *
 * @param {object} report The object written as `report.json`.
 * @returns {string} Markdown.
 */
export function renderMarkdown(report) {
  const verdictLine = {
    passed: 'Checks passed — awaiting human acceptance.',
    failed: 'Checks failed — rejected, back to the executor.',
    error: 'The checker could not run — no verdict on the target.',
  }[report.verdict];
  const rows = report.checks.map((c) => `| \`${c.id}\` | ${c.status} | ${c.reason ?? ''} |`.replace(/\n/g, ' '));
  return [
    '# Acceptance report',
    '',
    `**Verdict:** ${report.verdict} (exit code ${report.exitCode})`,
    '',
    verdictLine,
    '',
    `- Component: ${report.component}`,
    `- Commit: ${report.commit.sha ?? 'unknown'}${report.commit.dirty ? ' (working tree dirty)' : ''}`,
    `- Command: \`${report.command}\``,
    ...(report.params ? [`- Params checked: ${Object.entries(report.params).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(', ')}`] : []),
    `- Started: ${report.startedAt}`,
    `- Finished: ${report.finishedAt}`,
    '',
    '## Checks',
    '',
    '| Check | Status | Reason |',
    '| --- | --- | --- |',
    ...rows,
    '',
    '## Limits',
    '',
    report.limits,
    '',
  ].join('\n');
}

/**
 * Writes `report.json` and `report.md` into `outDir` (created if missing).
 *
 * @param {string} outDir
 * @param {object} report
 * @returns {Promise<void>}
 */
export async function writeReports(outDir, report) {
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  await fs.writeFile(path.join(outDir, 'report.md'), renderMarkdown(report));
}
