import type { Attempt, CheckInfo, CheckStatus, RunEvent, Status } from './api.ts';
import { ACTIVE_STATUSES, formatElapsed, STAGE_LABEL } from './wording.ts';

/**
 * Turns attempts and controller events into one step table per attempt and a comparison of the checks. It only
 * rearranges what the controller reported: the `Change` value compares two reported results and is not a new verdict.
 */

/** A check's state: the reported status, `checking` while the checker runs it, or `-` (no result). */
export type Cell = CheckStatus | 'checking' | '-';

/** How a check moved between the two latest valid attempts with results. */
export type Change = 'fixed' | 'broken' | 'still failing' | '=' | '-';

/** The strength of each action: a row of one file is labelled with the strongest it saw. */
const STRENGTH = { search: 0, read: 1, edit: 2 };

/**
 * One step of an attempt, in the order it first happened. An `action` row stands for every action on one path;
 * `edits` are the numbers of its requested-edit records.
 */
export type StepRow =
  | { kind: 'executor'; key: string; state: 'working' | 'finished' | '-'; file: string | null }
  | { kind: 'action'; key: string; action: 'read' | 'search' | 'edit'; path: string | null; edits: number[] }
  | { kind: 'check'; key: string; check: string; state: Cell; file: string | null };

/** One attempt with its steps. */
export interface AttemptTable {
  number: number;
  rows: StepRow[];
  /** The controller's verdict, `invalid` for an invalid attempt, or `-`. */
  verdict: string;
  duration: string;
  /** Start of the attempt that is running now, so that its duration can grow; otherwise `null`. */
  runningSince: string | null;
  /** Whether a commit, and so a diff, was recorded. */
  hasDiff: boolean;
  /** Evidence files that have been written and may be opened. */
  files: string[];
  /** Whether the checker reported any result of this attempt. */
  hasResults: boolean;
  /** What is working now; set only on the latest table of an active run. */
  pending: string | null;
}

/** The checks of the two latest valid attempts with results, side by side. */
export interface Comparison {
  before: number;
  after: number;
  rows: { id: string; before: Cell; after: Cell; change: Change }[];
}

/** The content of the progress view. */
export interface Progress {
  attempts: AttemptTable[];
  /** `null` until two valid attempts have results, so there is nothing to compare. */
  comparison: Comparison | null;
  /** Every reported reason, by attempt and then in check order. */
  reasons: { check: string; attempt: number; reason: string }[];
}

/**
 * How long a run executed: from `run-started` to the first later status in which the controller no longer
 * works, so the wait for a human decision does not count. `null` when the log has no such pair.
 *
 * @example
 * runDuration(events); // 3000
 */
export function runDuration(events: RunEvent[]): number | null {
  const start = events.find((e) => e.type === 'run-started');
  const end = start && events.find((e) => e.seq > start.seq && e.type === 'status' && !ACTIVE_STATUSES.has(e.data.status as Status));
  return start && end ? Date.parse(end.at) - Date.parse(start.at) : null;
}

/** Inputs of {@link buildProgress}. */
export interface ProgressInput {
  attempts: Attempt[];
  events: RunEvent[];
  /** Checks of the component, in the checker's order; empty when they could not be read. */
  checks: Pick<CheckInfo, 'id' | 'file'>[];
  status: Status;
}

/** The adapter file of each executor, as the controller names it in `executor-started`. */
const EXECUTOR_FILES: Record<string, string> = { claude: 'factory/executors/claude.ts', stub: 'factory/executors/stub.ts' };

function changeOf(before: Cell, after: Cell): Change {
  if (before !== 'passed' && before !== 'failed') return '-';
  if (after !== 'passed' && after !== 'failed') return '-';
  if (before === 'failed') return after === 'passed' ? 'fixed' : 'still failing';
  return after === 'failed' ? 'broken' : '=';
}

type CheckRow = Extract<StepRow, { kind: 'check' }>;
type ActionRow = Extract<StepRow, { kind: 'action' }>;

/**
 * Builds the step tables, the comparison and the reasons. A row exists only once its step has started; a later
 * result of the same check, or a later action on the same path, updates its row in place.
 *
 * @example
 * const progress = buildProgress({ attempts: run.attempts, events, checks: [{ id: 'build', file: 'checker/lib/server.mjs' }], status: run.status });
 * progress.attempts[0].rows[0]; // { kind: 'executor', state: 'finished', file: 'factory/executors/stub.ts', ... }
 */
export function buildProgress({ attempts, events, checks, status }: ProgressInput): Progress {
  const ofAttempt = (e: RunEvent): number => Number(e.data.attempt);
  const fileOf = new Map(checks.map((c) => [c.id, c.file]));
  const ids = checks.map((c) => c.id);
  const results = new Map<number, Map<string, { status: CheckStatus; reason: string | null }>>();
  const steps = new Set(['executor-started', 'executor-activity', 'check-started', 'check-result']);
  const numbers = [...new Set([...attempts.map((a) => a.number), ...events.filter((e) => steps.has(e.type)).map(ofAttempt)])].sort((a, b) => a - b);
  const latest = numbers.at(-1);
  const active = ACTIVE_STATUSES.has(status);

  const tables = numbers.map((number): AttemptTable => {
    const attempt = attempts.find((a) => a.number === number);
    const rows: StepRow[] = [];
    const checkRows = new Map<string, CheckRow>();
    const checkRow = (check: string): CheckRow => {
      let row = checkRows.get(check);
      if (!row) {
        row = { kind: 'check', key: `check-${check}`, check, state: 'checking', file: fileOf.get(check) ?? null };
        checkRows.set(check, row);
        rows.push(row);
        if (!ids.includes(check)) ids.push(check);
      }
      return row;
    };
    const fileRows = new Map<string, ActionRow>();
    let finished = false;
    for (const e of events) {
      if (ofAttempt(e) !== number) continue;
      const d = e.data;
      if (e.type === 'executor-started') {
        rows.push({ kind: 'executor', key: `executor-${e.seq}`, state: '-', file: EXECUTOR_FILES[String(d.executor)] ?? null });
      } else if (e.type === 'executor-finished') {
        finished = true;
      } else if (e.type === 'executor-activity') {
        const action = d.action === 'edit' || d.action === 'search' ? d.action : 'read';
        const path = typeof d.path === 'string' ? d.path : null;
        let row = path === null ? undefined : fileRows.get(path);
        if (!row) {
          row = { kind: 'action', key: `action-${e.seq}`, action, path, edits: [] };
          rows.push(row);
          if (path !== null) fileRows.set(path, row);
        }
        if (STRENGTH[action] > STRENGTH[row.action]) row.action = action;
        if (typeof d.edit === 'number') row.edits.push(d.edit);
      } else if (e.type === 'check-started') {
        checkRow(String(d.check));
      } else if (e.type === 'check-result') {
        const check = String(d.check);
        checkRow(check).state = d.status as CheckStatus;
        if (!results.has(number)) results.set(number, new Map());
        results.get(number)!.set(check, { status: d.status as CheckStatus, reason: (d.reason as string | null) || null });
      }
    }
    for (const row of rows) {
      if (row.kind === 'executor') row.state = finished ? 'finished' : active && number === latest ? 'working' : '-';
      // A check without a result is running only while the checker runs this attempt.
      if (row.kind === 'check' && row.state === 'checking' && !(status === 'checking' && number === latest)) row.state = '-';
    }
    const hasResults = results.has(number);
    const checkerEnded = typeof attempt?.checkerExitCode === 'number';
    const files = !attempt ? [] : [
      'task.md',
      // Every fix attempt is given the rejection of the one before it.
      ...(number > 1 ? ['feedback.md'] : []),
      // Results stream while the checker runs; the report exists once it has ended.
      ...(hasResults && (checkerEnded || attempt.finishedAt) ? ['report.md', 'report.json'] : []),
      ...(hasResults || checkerEnded ? ['checker.log'] : []),
      ...(attempt.sha ? ['sha.txt'] : []),
    ];
    return {
      number,
      rows,
      verdict: attempt?.invalid ? 'invalid' : attempt?.verdict ?? '-',
      duration: attempt?.finishedAt ? formatElapsed(Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt)) : '-',
      runningSince: active && number === latest && attempt && !attempt.finishedAt ? attempt.startedAt : null,
      hasDiff: Boolean(attempt?.sha),
      files,
      hasResults,
      pending: active && number === latest ? STAGE_LABEL[status] : null,
    };
  });

  const stateOf = (id: string, number: number): Cell => results.get(number)?.get(id)?.status ?? '-';
  const [before, after] = tables.filter((t) => t.hasResults && t.verdict !== 'invalid').slice(-2).map((t) => t.number);

  return {
    attempts: tables,
    comparison: after === undefined ? null : {
      before,
      after,
      rows: ids.map((id) => ({ id, before: stateOf(id, before), after: stateOf(id, after), change: changeOf(stateOf(id, before), stateOf(id, after)) })),
    },
    reasons: numbers.flatMap((attempt) => ids.flatMap((check) => {
      const reason = results.get(attempt)?.get(check)?.reason;
      return reason ? [{ check, attempt, reason }] : [];
    })),
  };
}
