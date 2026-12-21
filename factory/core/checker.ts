import { join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import type { ProcessTracker } from './process.ts';

/** The parts of the checker's `report.json` the controller reads. */
export interface CheckerReport {
  verdict: 'passed' | 'failed' | 'error';
  exitCode: 0 | 1 | 2;
  /** The component that was checked. */
  component?: string;
  commit: { sha: string | null; dirty: boolean | null };
  command: string;
  /** Effective params the checker verified (defaults included). */
  params?: Record<string, string>;
  checks: { id: string; status: string; reason: string | null }[];
}

/** Outcome of one checker invocation. */
export interface CheckerRun {
  /** 0 passed, 1 failed, 2 environment error (also used when the checker could not be started). */
  exitCode: number | null;
  /** The command line that ran, for the evidence. */
  command: string;
  reportDir: string;
  /** Parsed `report.json`, or `null` when none was written. */
  report: CheckerReport | null;
  stopped: boolean;
}

/** Inputs of a checker invocation. */
export interface CheckerInput {
  /** The read-only checker snapshot directory (`.../<sha>/checker`). */
  snapshotDir: string;
  /** Registry key of the component to check, taken from the approved card and passed as `--component`. */
  component: string;
  /** Approved params of the card, passed as `--params`; `undefined` when the card has none (the checker applies the defaults). */
  params?: Record<string, string>;
  /** The workspace to verify (the attempt's committed code). */
  workspaceDir: string;
  /** Where `report.json` and `report.md` are written. */
  reportDir: string;
  logFile: string;
  processes: ProcessTracker;
}

/** Function that runs the checker; replaceable in tests. */
export type CheckerRunner = (input: CheckerInput) => Promise<CheckerRun>;

/**
 * Runs the pinned checker snapshot against the workspace:
 * `node <snapshot>/run.mjs --component <id> [--params <json>] --target <workspace> --out <dir>`. The component
 * and the params come from the approved card; the checker never reads the card itself.
 * The checker is trusted code and keeps the full environment (it needs a browser).
 * Exit codes map as `0` passed, `1` failed, `2` environment error.
 *
 * @example
 * const run = await runSnapshotChecker({ snapshotDir, workspaceDir, reportDir, logFile, processes });
 */
export const runSnapshotChecker: CheckerRunner = async (input) => {
  const paramsJson = input.params && Object.keys(input.params).length ? JSON.stringify(input.params) : null;
  const args = [join(input.snapshotDir, 'run.mjs'), '--component', input.component, ...(paramsJson ? ['--params', paramsJson] : []), '--target', input.workspaceDir, '--out', input.reportDir];
  const command = `node checker/run.mjs --component ${input.component}${paramsJson ? ` --params '${paramsJson}'` : ''} --target . --out ${input.reportDir}`;
  const result = await input.processes.run({
    command: process.execPath,
    args,
    cwd: input.workspaceDir,
    env: Object.fromEntries(Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined)),
    logFile: input.logFile,
  });
  const reportFile = join(input.reportDir, 'report.json');
  const report = existsSync(reportFile) ? (JSON.parse(readFileSync(reportFile, 'utf8')) as CheckerReport) : null;
  const stopped = input.processes.isStopped;
  return { exitCode: result.spawnError ? 2 : result.exitCode, command, reportDir: input.reportDir, report, stopped };
};

/** Failed checks of a report as text for the next attempt: ids and reasons only, never checker files. */
export function renderFeedback(report: CheckerReport | null, invalidReason: string | null): string {
  const lines = (report?.checks ?? []).filter((c) => c.status === 'failed').map((c) => `- ${c.id}: ${c.reason ?? 'failed'}`);
  if (invalidReason) lines.push(`- attempt-invalid: ${invalidReason}`);
  return lines.length ? lines.join('\n') + '\n' : '- the checker rejected the attempt without a failed check id\n';
}
