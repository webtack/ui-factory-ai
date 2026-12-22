import type { Attempt, CheckStatus, RunEvent, Status } from './api.ts';
import { describeActivity, formatElapsed } from './wording.ts';

/**
 * Turns attempts and controller events into the progress table. It only rearranges what the controller
 * reported: the `Change` value compares two reported results and is not a new verdict.
 */

/** A check cell: the reported status, `checking` while the checker runs the attempt, or `-` (no result). */
export type Cell = CheckStatus | 'checking' | '-';

/** How a check moved between the two latest valid attempts with results. */
export type Change = 'fixed' | 'broken' | 'still failing' | '=' | '-';

/** One attempt as a column of the table. */
export interface ProgressColumn {
  number: number;
  /** What the executor does or did: its latest file action, `finished`, `working` or `-`. */
  executor: string;
  /** The controller's verdict, `invalid` for an invalid attempt, or `-`. */
  verdict: string;
  duration: string;
  /** Whether a commit, and so a diff, was recorded. */
  hasDiff: boolean;
  /** Evidence files that have been written and may be opened. */
  files: string[];
  /** Whether the checker reported any check of this attempt. */
  hasResults: boolean;
}

/** The content of the progress table. */
export interface Progress {
  columns: ProgressColumn[];
  rows: { id: string; cells: Cell[]; change: Change | null }[];
  /** True when two or more valid attempts have results, so there is something to compare. */
  hasChange: boolean;
  /** Every reported reason, by attempt and then in row order. */
  reasons: { check: string; attempt: number; reason: string }[];
}

/** Inputs of {@link buildProgress}. */
export interface ProgressInput {
  attempts: Attempt[];
  events: RunEvent[];
  /** Check ids of the component, in the checker's order; empty when they could not be read. */
  checkIds: string[];
  status: Status;
}

function changeOf(before: Cell, after: Cell): Change {
  if (before !== 'passed' && before !== 'failed') return '-';
  if (after !== 'passed' && after !== 'failed') return '-';
  if (before === 'failed') return after === 'passed' ? 'fixed' : 'still failing';
  return after === 'failed' ? 'broken' : '=';
}

/**
 * Builds the rows, columns, reasons and the `Change` values of the progress table.
 *
 * @example
 * const table = buildProgress({ attempts: run.attempts, events, checkIds: ['build'], status: run.status });
 * table.rows[0]; // { id: 'build', cells: ['failed', 'passed'], change: 'fixed' }
 */
export function buildProgress({ attempts, events, checkIds, status }: ProgressInput): Progress {
  const ofAttempt = (e: RunEvent): number => Number(e.data.attempt);
  const results = new Map<number, Map<string, { status: CheckStatus; reason: string | null }>>();
  const ids = [...checkIds];
  for (const e of events) {
    if (e.type !== 'check-result') continue;
    const check = String(e.data.check);
    const number = ofAttempt(e);
    if (!results.has(number)) results.set(number, new Map());
    results.get(number)!.set(check, { status: e.data.status as CheckStatus, reason: (e.data.reason as string | null) || null });
    if (!ids.includes(check)) ids.push(check);
  }

  const started = events.filter((e) => e.type === 'executor-started').map(ofAttempt);
  const numbers = [...new Set([...attempts.map((a) => a.number), ...started, ...results.keys()])].sort((a, b) => a - b);
  const latest = numbers.at(-1);
  const active = status === 'executing' || status === 'checking' || status === 'rejected';

  const columns = numbers.map((number): ProgressColumn => {
    const attempt = attempts.find((a) => a.number === number);
    const hasResults = results.has(number);
    const own = events.filter((e) => ofAttempt(e) === number);
    const finished = own.some((e) => e.type === 'executor-finished');
    const activity = own.filter((e) => e.type === 'executor-activity').at(-1);
    const working = active && number === latest;
    const executor = finished ? 'finished' : activity ? describeActivity(activity.data) : working ? 'working' : '-';
    const checkerEnded = typeof attempt?.checkerExitCode === 'number';
    const files = !attempt ? [] : [
      'task.md',
      // Every fix attempt is given the rejection of the one before it.
      ...(number > 1 ? ['feedback.md'] : []),
      ...(hasResults ? ['report.md', 'report.json'] : []),
      ...(hasResults || checkerEnded ? ['checker.log'] : []),
      ...(attempt.sha ? ['sha.txt'] : []),
    ];
    return {
      number,
      executor,
      verdict: attempt?.invalid ? 'invalid' : attempt?.verdict ?? '-',
      duration: attempt?.finishedAt ? formatElapsed(Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt)) : '-',
      hasDiff: Boolean(attempt?.sha),
      files,
      hasResults,
    };
  });

  const cell = (id: string, number: number): Cell =>
    results.get(number)?.get(id)?.status ?? (status === 'checking' && number === latest && !results.has(number) ? 'checking' : '-');
  const compared = columns.filter((c) => c.hasResults && c.verdict !== 'invalid').slice(-2).map((c) => c.number);
  const hasChange = compared.length === 2;

  return {
    columns,
    rows: ids.map((id) => ({ id, cells: numbers.map((n) => cell(id, n)), change: hasChange ? changeOf(cell(id, compared[0]), cell(id, compared[1])) : null })),
    hasChange,
    reasons: numbers.flatMap((attempt) => ids.flatMap((check) => {
      const reason = results.get(attempt)?.get(check)?.reason;
      return reason ? [{ check, attempt, reason }] : [];
    })),
  };
}
