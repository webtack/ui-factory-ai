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
  /** Folder with the component, the demo stand and the build configuration; the only place the executor may write. */
  workspaceDir: string;
  /** Task text rendered from the approved card. */
  task: string;
  /** Path of the task text file. */
  taskFile: string;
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
  /** Called for each file action while the executor works, by executors that report their actions. */
  onActivity?: (activity: ExecutorActivity) => void;
}

/** The change an edit or write step asked for, as the executor stated it (not necessarily what was kept). */
export interface RequestedEdit {
  /** Text to be replaced; `null` when the whole file is written. */
  old: string | null;
  new: string;
  /** The last message the executor wrote before this call in the same attempt; absent when it wrote none. */
  remark?: string;
}

/**
 * One file action of a working executor. Only `requested` holds file content and an agent message (the remark);
 * the controller stores it apart from the event log.
 */
export interface ExecutorActivity {
  action: 'read' | 'search' | 'edit';
  /** Path relative to the workspace (`.` is the workspace itself); `null` when none was named or it is outside. */
  path: string | null;
  /** The requested change of an edit inside the workspace. */
  requested?: RequestedEdit;
}

/** Token counts an executor reported; `null` where it gave none. */
export interface TokenUsage {
  input: number | null;
  output: number | null;
  cacheRead: number | null;
  cacheWrite: number | null;
}

/**
 * What an attempt spent, as the executor reported it. `costUsd` is the CLI's estimate, not a bill.
 * `unknown` means a model may have been called but nothing was reported; it is never recorded as zero.
 */
export type ExecutorUsage =
  | { status: 'reported'; costUsd: number; tokens: TokenUsage }
  | { status: 'unknown' }
  | { status: 'no-model' };

/** What an executor reports about itself. It is a log line, not evidence of correctness. */
export interface ExecutorResult {
  exitCode: number | null;
  /** Set when the executor could not be started; the run becomes `environment-error`. */
  spawnError: string | null;
  usage: ExecutorUsage;
}

/** Which executor the factory is set up with, and whether it can act on a card's instruction. */
export interface ExecutorSetup {
  name: string;
  /** False for an executor that calls no model, such as the stub: an instruction is then refused. */
  followsInstructions: boolean;
  /** Set in seeded defect mode: the defective version every attempt receives. */
  seededDefect?: { ref: string; sha: string };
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
