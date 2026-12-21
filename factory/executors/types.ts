import type { ProcessTracker } from '../core/process.ts';

/**
 * Executor contract. An executor receives a workspace and a task and leaves its changes in the workspace.
 * It never commits, never touches the checker, and its own "done" is not an acceptance signal.
 *
 * The command form of the contract passes the inputs as environment variables:
 * `FACTORY_WORKSPACE`, `FACTORY_TASK_FILE`, `FACTORY_PREVIOUS_REPORT` (see {@link contractEnv}).
 */
export interface ExecutorInput {
  /** Attempt number, 1 for the initial attempt. */
  attempt: number;
  /** Detached worktree without `checker/`; the only place the executor may write. */
  workspaceDir: string;
  /** Task text rendered from the approved card. */
  task: string;
  /** Path of the task text file. */
  taskFile: string;
  /**
   * The card's effective params resolved to the concrete values the demo page takes (palette ids become CSS
   * colours, a size stays its id). Built by the controller from the approved card and the component
   * declaration; `{}` for a component without params. The executor never reads the card itself.
   *
   * @example
   * { text: 'Pay', background: '#b00020', color: '#ffd60a', size: 'small' }
   */
  params: Record<string, string>;
  /** Feedback from the previous failed report (failing check ids and reasons only), or `null` on attempt 1. */
  feedback: string | null;
  /** Path of the feedback file, or `null`. */
  feedbackFile: string | null;
  /** Where the executor's output is logged. */
  logFile: string;
  /** Spawns processes so that a stop can end them. */
  processes: ProcessTracker;
  /** Per-run budget in US dollars. */
  budgetUsd: number;
}

/** What an executor reports about itself. It is a log line, not evidence of correctness. */
export interface ExecutorResult {
  exitCode: number | null;
  /** Set when the executor could not be started; the run becomes `environment-error`. */
  spawnError: string | null;
}

/** A pluggable executor. */
export interface Executor {
  readonly name: string;
  run(input: ExecutorInput): Promise<ExecutorResult>;
}

/**
 * Environment variables of the command contract.
 *
 * @example
 * contractEnv(input); // { FACTORY_WORKSPACE: '/…/workspace', FACTORY_TASK_FILE: '…', FACTORY_PREVIOUS_REPORT: '' }
 */
export function contractEnv(input: ExecutorInput): Record<string, string> {
  return {
    FACTORY_WORKSPACE: input.workspaceDir,
    FACTORY_TASK_FILE: input.taskFile,
    FACTORY_PREVIOUS_REPORT: input.feedbackFile ?? '',
  };
}
