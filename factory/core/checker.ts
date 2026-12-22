import { join } from 'node:path';
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
import type { ProcessTracker } from './process.ts';

/** The parts of the checker's `report.json` the controller reads. */
export interface CheckerReport {
  verdict: 'passed' | 'failed' | 'error';
  exitCode: 0 | 1 | 2;
  /** The component that was checked. */
  component?: string;
  commit: { sha: string | null; dirty: boolean | null };
  command: string;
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

/** One progress line of a running checker: a check started (`running`) or has a result. */
export interface CheckProgress {
  id: string;
  status: 'running' | 'passed' | 'failed' | 'not-run';
  reason: string | null;
}

/** Start of a progress line (mirrors `PROGRESS_PREFIX` of `checker/lib/main.mjs`). */
const PROGRESS_PREFIX = '@@check ';

/**
 * The progress a checker output line reports, or `null` for any other line.
 *
 * @example
 * parseProgress('@@check {"id":"build","status":"running","reason":null}'); // { id: 'build', status: 'running', reason: null }
 */
export function parseProgress(line: string): CheckProgress | null {
  if (!line.startsWith(PROGRESS_PREFIX)) return null;
  try {
    const { id, status, reason } = JSON.parse(line.slice(PROGRESS_PREFIX.length)) as Record<string, unknown>;
    if (typeof id !== 'string' || (status !== 'running' && status !== 'passed' && status !== 'failed' && status !== 'not-run')) return null;
    return { id, status, reason: typeof reason === 'string' ? reason : null };
  } catch {
    return null;
  }
}

/** Inputs of a checker invocation. */
export interface CheckerInput {
  /** The read-only checker snapshot directory (`.../<sha>/checker`). */
  snapshotDir: string;
  /** Registry key of the component to check, taken from the approved card and passed as `--component`. */
  component: string;
  /** The workspace to verify (the attempt's committed code). */
  workspaceDir: string;
  /** Where `report.json` and `report.md` are written. */
  reportDir: string;
  logFile: string;
  processes: ProcessTracker;
  /** Called for each progress line while the checker runs. */
  onProgress?: (progress: CheckProgress) => void;
}

/** Function that runs the checker; replaceable in tests. */
export type CheckerRunner = (input: CheckerInput) => Promise<CheckerRun>;

/**
 * Runs the pinned checker snapshot against the workspace:
 * `node <snapshot>/run.mjs --component <id> --target <workspace> --out <dir>`. The component comes from the
 * approved card; the checker never reads the card itself and never receives the instruction.
 * The checker is trusted code and keeps the full environment (it needs a browser).
 * Exit codes map as `0` passed, `1` failed, `2` environment error.
 * Every stdout line is kept in `logFile`; progress lines are also passed to `onProgress`.
 *
 * @example
 * const run = await runSnapshotChecker({ snapshotDir, workspaceDir, reportDir, logFile, processes });
 */
export const runSnapshotChecker: CheckerRunner = async (input) => {
  const args = [join(input.snapshotDir, 'run.mjs'), '--component', input.component, '--target', input.workspaceDir, '--out', input.reportDir];
  const command = `node checker/run.mjs --component ${input.component} --target . --out ${input.reportDir}`;
  const result = await input.processes.run({
    command: process.execPath,
    args,
    cwd: input.workspaceDir,
    env: Object.fromEntries(Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined)),
    logFile: input.logFile,
    onStdoutLine: (line) => {
      appendFileSync(input.logFile, `${line}\n`);
      const progress = parseProgress(line);
      if (progress) input.onProgress?.(progress);
    },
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
