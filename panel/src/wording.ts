import type { CheckStatus, RunEvent, Status } from './api.ts';

/**
 * Status wording. It must never read as stronger than the evidence: a green run is "awaiting
 * human acceptance", and a check that did not run is "not run", never "passed".
 */

/** Short stage label shown on the run screen. */
export const STAGE_LABEL: Record<Status, string> = {
  draft: 'Draft card',
  'awaiting-approval': 'Awaiting approval of the card',
  approved: 'Approved, not started',
  executing: 'Executor is writing the component',
  checking: 'Independent checker is running',
  rejected: 'Rejected by the checker, preparing a fix attempt',
  'passed-awaiting-human': 'Checks passed, awaiting human acceptance',
  'handed-to-human': 'Handed to a human',
  'environment-error': 'Environment error',
  'isolation-violation': 'Isolation violation',
  stopped: 'Stopped',
  accepted: 'Accepted by a human',
  declined: 'Declined by a human',
};

/** Check status as the person reads it. */
export const CHECK_LABEL: Record<CheckStatus, string> = { passed: 'passed', failed: 'failed', 'not-run': 'not run' };

/** Statuses of a run the controller is still working on (run screen). */
export const ACTIVE_STATUSES: ReadonlySet<Status> = new Set<Status>(['executing', 'checking', 'rejected']);

/** Statuses of a run before it starts (order and card screens). */
export const ORDER_STATUSES: ReadonlySet<Status> = new Set<Status>(['draft', 'awaiting-approval', 'approved']);

/** Which view shows a run (`order` covers the order and the requirement card). */
export function screenFor(status: Status | null): 'order' | 'run' | 'result' {
  if (status === null || ORDER_STATUSES.has(status)) return 'order';
  return ACTIVE_STATUSES.has(status) ? 'run' : 'result';
}

/**
 * A duration as a person reads it.
 *
 * @example
 * formatElapsed(65_000); // "1 min 5 s"
 */
export function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

const text = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

/**
 * What an `executor-activity` event reports: the action and the file.
 *
 * @example
 * describeActivity({ action: 'edit', path: 'src/button/button.css' }); // "edits src/button/button.css"
 */
export function describeActivity(data: Record<string, unknown>): string {
  const verb = data.action === 'edit' ? 'edits' : data.action === 'search' ? 'searches' : 'reads';
  const target = data.path === '.' ? 'the workspace' : text(data.path) || (data.action === 'search' ? 'files' : 'a file outside the workspace');
  return `${verb} ${target}`;
}

/**
 * One event-log entry as a readable line. Only controller events are described; the agent's own
 * conversation is never shown.
 *
 * @example
 * describeEvent({ seq: 4, at: '', type: 'check-result', data: { check: 'build', status: 'passed' } }); // "build passed"
 */
export function describeEvent(event: RunEvent): string {
  const d = event.data;
  switch (event.type) {
    case 'run-created': return 'Run created';
    case 'run-started': return 'Run started';
    case 'status': return `Stage: ${STAGE_LABEL[d.status as Status] ?? text(d.status)}${d.attempt ? ` (attempt ${text(d.attempt)})` : ''}`;
    case 'executor-started': return `Attempt ${text(d.attempt)}: executor started`;
    case 'executor-activity': return `Attempt ${text(d.attempt)}: executor ${describeActivity(d)}`;
    case 'executor-finished': return `Attempt ${text(d.attempt)}: executor finished`;
    case 'check-started': return `${text(d.check)} started`;
    case 'check-result': return `${text(d.check)} ${CHECK_LABEL[d.status as CheckStatus] ?? text(d.status)}${d.reason ? ` (${text(d.reason)})` : ''}`;
    case 'preview-ready': return `Attempt ${text(d.attempt)}: preview is ready`;
    case 'attempt-invalid': return `Attempt ${text(d.attempt)} is invalid: ${text(d.reason)}`;
    case 'attempt-limit-reached': return `Attempt limit reached after ${text(d.attempts)} attempts`;
    case 'time-limit-reached': return `Time limit of ${text(d.timeLimitSeconds)} seconds reached`;
    case 'isolation-violation': return `Isolation violation on attempt ${text(d.attempt)}`;
    case 'start-refused': return `Start refused: ${text(d.reason)}`;
    case 'stop-requested': return 'Stop requested';
    case 'run-crashed': return `The run crashed: ${text(d.message)}`;
    default: return event.type;
  }
}
