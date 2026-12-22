/**
 * The run state machine as a pure function: no I/O, no clock, so every transition is unit-testable.
 *
 * `draft -> awaiting-approval -> approved -> executing -> checking ->
 *  { passed-awaiting-human | rejected -> executing | handed-to-human | environment-error |
 *    isolation-violation | stopped }`, and after `passed-awaiting-human`: `accepted | declined`.
 * An executor that changed nothing although the card has an instruction goes from `executing` straight
 * to `handed-to-human`, and so does a run whose time limit expires while it executes, checks or is rejected.
 */

/** Every status a run can have. */
export const STATUSES = [
  'draft',
  'awaiting-approval',
  'approved',
  'executing',
  'checking',
  'rejected',
  'passed-awaiting-human',
  'handed-to-human',
  'environment-error',
  'isolation-violation',
  'stopped',
  'accepted',
  'declined',
] as const;
export type Status = (typeof STATUSES)[number];

/** Events that move a run between statuses. */
export const EVENTS = [
  'submit', // draft card is ready for a human
  'approve', // a human approved the current card version
  'edit', // the card text changed: any approval is void
  'start', // controller begins an attempt
  'executor-done', // executor finished; code is committed and ready to check
  'no-changes', // the card has an instruction and the executor changed nothing: nothing to check
  'check-passed', // checker exit code 0
  'check-failed', // checker exit code 1 (or an invalid attempt)
  'check-error', // checker exit code 2: environment problem, not a defect
  'isolation-violation', // the checker snapshot or digest did not verify
  'retry', // a rejected run starts a fix attempt
  'give-up', // a rejected run has no attempts left
  'time-limit', // the run's wall-clock limit expired: hand over to a human
  'stop', // a human stopped the run
  'accept', // explicit human decision
  'decline', // explicit human decision
] as const;
export type RunEvent = (typeof EVENTS)[number];

/** Statuses from which no further automatic progress happens. */
export const TERMINAL: ReadonlySet<Status> = new Set<Status>([
  'handed-to-human',
  'environment-error',
  'isolation-violation',
  'stopped',
  'accepted',
  'declined',
]);

const TABLE: Partial<Record<Status, Partial<Record<RunEvent, Status>>>> = {
  draft: { submit: 'awaiting-approval', edit: 'draft', stop: 'stopped' },
  'awaiting-approval': { approve: 'approved', edit: 'awaiting-approval', stop: 'stopped' },
  approved: { start: 'executing', edit: 'awaiting-approval', stop: 'stopped' },
  executing: { 'executor-done': 'checking', 'no-changes': 'handed-to-human', 'isolation-violation': 'isolation-violation', 'check-error': 'environment-error', 'time-limit': 'handed-to-human', stop: 'stopped' },
  checking: {
    'check-passed': 'passed-awaiting-human',
    'check-failed': 'rejected',
    'check-error': 'environment-error',
    'isolation-violation': 'isolation-violation',
    'time-limit': 'handed-to-human',
    stop: 'stopped',
  },
  rejected: { retry: 'executing', 'give-up': 'handed-to-human', 'time-limit': 'handed-to-human', stop: 'stopped' },
  'passed-awaiting-human': { accept: 'accepted', decline: 'declined' },
};

/** Thrown for a transition the machine does not allow. */
export class IllegalTransitionError extends Error {
  readonly from: Status;
  readonly event: RunEvent;

  constructor(from: Status, event: RunEvent) {
    super(`Illegal transition: "${event}" is not allowed in status "${from}".`);
    this.name = 'IllegalTransitionError';
    this.from = from;
    this.event = event;
  }
}

/**
 * Returns the next status.
 *
 * @throws {IllegalTransitionError} when `event` is not legal in `from` (for example `approved` cannot jump to `accepted`).
 * @example
 * transition('approved', 'start'); // 'executing'
 * transition('approved', 'accept'); // throws
 */
export function transition(from: Status, event: RunEvent): Status {
  const next = TABLE[from]?.[event];
  if (next === undefined) throw new IllegalTransitionError(from, event);
  return next;
}

/** Whether `event` is legal in `from`. */
export function canTransition(from: Status, event: RunEvent): boolean {
  return TABLE[from]?.[event] !== undefined;
}

/**
 * Decides what follows a rejected check: another attempt or a handoff.
 * Attempt 1 is the initial one; with `maxFixAttempts = 2` attempts 2 and 3 are fixes.
 *
 * @param attemptsDone number of attempts already checked, including the rejected one.
 * @example
 * afterRejection(1, 2); // 'retry'
 * afterRejection(3, 2); // 'give-up'
 */
export function afterRejection(attemptsDone: number, maxFixAttempts: number): 'retry' | 'give-up' {
  return attemptsDone < 1 + maxFixAttempts ? 'retry' : 'give-up';
}
