import path from 'node:path';
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import config from '../playwright.config.mjs';
import { serveDirectory } from './server.mjs';
import { runBuild } from './checks/build.mjs';
import { SHARED_BROWSER_CHECKS, checkIds } from './checks.mjs';
import { CheckFailure } from './helpers.mjs';
import { loadComponent } from './components.mjs';
import { LIMITS_STATEMENT, readGitState, decide, writeReports } from './report.mjs';

/**
 * Runs one browser check on a fresh page so failures cannot cascade.
 *
 * @returns {Promise<{id: string, status: string, reason: string|null}>}
 * @throws {Error} Anything that is not a check failure (browser crash, ...); the caller maps it to exit code 2.
 */
async function runBrowserCheck(browser, url, check) {
  const context = await browser.newContext({ viewport: config.use.viewport });
  context.setDefaultTimeout(config.actionTimeout);
  try {
    const page = await context.newPage();
    await page.goto(url);
    const result = await check.run({ page });
    return { id: check.id, ...result };
  } catch (error) {
    if (error instanceof CheckFailure || error?.name === 'TimeoutError') {
      return { id: check.id, status: 'failed', reason: error.message.split('\n')[0] };
    }
    throw error;
  } finally {
    await context.close().catch(() => {});
  }
}

/** Start of a progress line on stdout; the factory controller reads these while the checker runs. */
export const PROGRESS_PREFIX = '@@check ';

/**
 * Prints one progress line. It only informs: `report.json` and the exit code stay the only source of the verdict.
 *
 * @param {string} id Check id.
 * @param {'running'|'passed'|'failed'|'not-run'} status
 * @param {string|null} [reason]
 * @example
 * printProgress('build', 'running'); // @@check {"id":"build","status":"running","reason":null}
 */
function printProgress(id, status, reason = null) {
  console.log(`${PROGRESS_PREFIX}${JSON.stringify({ id, status, reason })}`);
}

/**
 * Runs the whole acceptance procedure and writes the reports.
 *
 * @param {{component: string, target: string|null, dist: string|null, out: string|null, browserPath: string|null}} options
 * @param {string[]} argv Raw arguments, recorded as the command in the report.
 * @returns {Promise<0|1|2>} The process exit code.
 */
export async function main(options, argv) {
  const startedAt = new Date().toISOString();
  const target = path.resolve(options.target ?? '.');
  const outDir = path.resolve(options.out ?? 'acceptance-report');
  const commit = readGitState(target);
  const results = new Map();
  /** Records a result and reports it at once. */
  const record = (result) => {
    results.set(result.id, result);
    printProgress(result.id, result.status, result.reason);
  };
  let environmentError = null;
  let server = null;
  let browser = null;
  /** Checks of the selected component; stays empty when it cannot be loaded. */
  let componentChecks = [];

  try {
    // First step: an unknown or unsupported component is an environment error before anything runs.
    const component = await loadComponent(options.component ?? 'button');
    componentChecks = component.checks;
    const browserChecks = [...componentChecks, ...SHARED_BROWSER_CHECKS];

    if (!fs.existsSync(target)) throw new Error(`Target directory does not exist: ${target}`);

    let distDir;
    if (options.dist) {
      distDir = path.resolve(options.dist);
      record({ id: 'build', status: 'not-run', reason: 'A prebuilt --dist was given; the build step was skipped' });
    } else {
      printProgress('build', 'running');
      const build = await runBuild(target);
      distDir = path.join(target, 'dist');
      if (build.ok) {
        record({ id: 'build', status: 'passed', reason: null });
      } else {
        record({ id: 'build', status: 'failed', reason: `npm run build exited with code ${build.code}: ${build.output.trim().split('\n').pop()}` });
      }
    }

    const buildFailed = results.get('build').status === 'failed';
    if (buildFailed) {
      for (const check of browserChecks) {
        record({ id: check.id, status: 'not-run', reason: 'The build failed' });
      }
    } else {
      if (!fs.existsSync(path.join(distDir, 'index.html'))) throw new Error(`No index.html in ${distDir}`);
      server = await serveDirectory(distDir);
      browser = await chromium.launch({ headless: config.use.headless, executablePath: options.browserPath ?? undefined });
      for (const check of browserChecks) {
        printProgress(check.id, 'running');
        record(await runBrowserCheck(browser, server.url, check));
      }
    }
  } catch (error) {
    environmentError = error;
  } finally {
    await browser?.close().catch(() => {});
    await server?.close().catch(() => {});
  }

  // After an environment error nothing is a verdict on the target: no check may stay "failed".
  const checks = checkIds(componentChecks).map((id) =>
    !environmentError && results.has(id)
      ? results.get(id)
      : { id, status: 'not-run', reason: environmentError ? `Checker error: ${environmentError.message.split('\n')[0]}` : 'Not executed' },
  );
  const { verdict, exitCode } = decide(checks, Boolean(environmentError));
  const report = {
    verdict,
    exitCode,
    component: options.component ?? 'button',
    commit,
    command: `node checker/run.mjs ${argv.join(' ')}`.trim(),
    startedAt,
    finishedAt: new Date().toISOString(),
    checks,
    limits: LIMITS_STATEMENT,
  };
  try {
    await writeReports(outDir, report);
  } catch (error) {
    console.error(`Cannot write the report to ${outDir}: ${error.message}`);
    return 2;
  }
  console.log(`${verdict.toUpperCase()} (exit ${exitCode}); report: ${path.join(outDir, 'report.md')}`);
  for (const c of checks) console.log(`  ${c.status.padEnd(7)} ${c.id}${c.reason ? ` - ${c.reason}` : ''}`);
  return exitCode;
}
