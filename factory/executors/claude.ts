import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { ExecutorPolicy } from '../isolation/policy.ts';
import { contractEnv, type Executor, type ExecutorInput, type ExecutorResult } from './types.ts';

/** Settings of the Claude Code adapter. */
export interface ClaudeExecutorOptions {
  /** Claude Code executable. */
  bin: string;
  /** Policy from `generatePolicy`; its `env` is the complete environment of the process. */
  policy: ExecutorPolicy;
  /** Where the generated settings file is written (outside the workspace, in the attempt's evidence directory). */
  settingsFile: string;
}

/** The exact command the adapter runs, as recorded in the evidence. */
export interface ClaudeCommand {
  command: string;
  args: string[];
  env: Record<string, string>;
}

/** Builds the prompt: the task, plus the failing check ids and reasons on a fix attempt. */
export function buildPrompt(input: Pick<ExecutorInput, 'task' | 'feedback' | 'attempt'>): string {
  const parts = [
    'You are the executor of a UI component factory. Implement the task below in the current directory.',
    'Do not touch any file outside this directory. Do not commit. Acceptance is decided by an independent checker, not by you.',
    '',
    input.task,
  ];
  if (input.feedback) {
    parts.push('', `This is fix attempt ${input.attempt}. The previous attempt was rejected. Failed checks:`, input.feedback);
  }
  return parts.join('\n');
}

/**
 * Builds the `claude -p` command for one attempt.
 *
 * Flags were checked against `claude --help`: `-p/--print`, `--settings <file>`, `--max-budget-usd <amount>`,
 * `--no-session-persistence`, `--setting-sources`. The environment is exactly `policy.env` (a scrubbed
 * allow-list) plus the command contract variables.
 *
 * @example
 * const cmd = buildClaudeCommand(options, input);
 * cmd.args; // ['-p', '<prompt>', '--settings', '…/settings.json', '--max-budget-usd', '5', …]
 */
export function buildClaudeCommand(options: ClaudeExecutorOptions, input: ExecutorInput): ClaudeCommand {
  return {
    command: options.bin,
    args: [
      '-p',
      buildPrompt(input),
      '--settings',
      options.settingsFile,
      '--setting-sources',
      'project',
      '--max-budget-usd',
      String(input.budgetUsd),
      '--no-session-persistence',
    ],
    env: { ...options.policy.env, ...contractEnv(input) },
  };
}

/**
 * Executor that runs Claude Code headlessly inside the isolated workspace, restricted by the
 * `checker-isolation` policy (sandbox on, writes limited to the workspace, checker and runs denied).
 */
export class ClaudeExecutor implements Executor {
  readonly name = 'claude';
  private readonly options: ClaudeExecutorOptions;

  constructor(options: ClaudeExecutorOptions) {
    this.options = options;
  }

  async run(input: ExecutorInput): Promise<ExecutorResult> {
    mkdirSync(dirname(this.options.settingsFile), { recursive: true });
    writeFileSync(this.options.settingsFile, JSON.stringify(this.options.policy.settings, null, 2) + '\n');
    const cmd = buildClaudeCommand(this.options, input);
    const result = await input.processes.run({ ...cmd, cwd: input.workspaceDir, logFile: input.logFile });
    return { exitCode: result.exitCode, spawnError: result.spawnError };
  }
}
