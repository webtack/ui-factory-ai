import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ExecutorPolicy } from '../isolation/policy.ts';
import { createStreamReader } from './claude-stream.ts';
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

/** The only tools the executor gets: reading, searching and editing files, none that runs code. */
export const EXECUTOR_TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep'] as const;

/** Name of the raw output file, next to the attempt's log. */
export const STREAM_FILE = 'executor.stream.jsonl';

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
 * Flags were checked against `claude --help` (2.1.355): `-p/--print`, `--settings <file>`,
 * `--max-budget-usd <amount>`, `--no-session-persistence`, `--setting-sources`, `--tools`, `--strict-mcp-config`,
 * `--permission-mode` and `--permission-prompts`. The output is `--output-format stream-json`, which the CLI
 * accepts with `-p` only together with `--verbose`. The executor gets {@link EXECUTOR_TOOLS} only, so it can run no
 * command, and no MCP server is loaded. The environment is exactly `policy.env` (a scrubbed allow-list plus what
 * the factory sets) plus the command contract variables. Because that sets `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`, the CLI
 * (2.1.355) forces the permission mode to `default`; the allow rules of the settings file then permit the edits.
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
      '--tools',
      EXECUTOR_TOOLS.join(','),
      '--strict-mcp-config',
      '--permission-mode',
      'acceptEdits',
      '--permission-prompts',
      'none',
      '--max-budget-usd',
      String(input.budgetUsd),
      '--no-session-persistence',
      '--output-format',
      'stream-json',
      '--verbose',
    ],
    env: { ...options.policy.env, ...contractEnv(input) },
  };
}

/**
 * Executor that runs Claude Code headlessly inside the isolated workspace, restricted by the
 * `checker-isolation` policy (sandbox on, writes limited to the workspace, checker and runs denied).
 *
 * Next to `input.logFile` it writes the raw streamed output to {@link STREAM_FILE}; that file holds file
 * contents and is not served by the API. The log itself gets stderr and the final answer text.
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
    const streamFile = join(dirname(input.logFile), STREAM_FILE);
    mkdirSync(dirname(streamFile), { recursive: true });
    writeFileSync(streamFile, '');
    const reader = createStreamReader(input.workspaceDir, input.onActivity);
    const result = await input.processes.run({
      ...cmd,
      cwd: input.workspaceDir,
      logFile: input.logFile,
      onStdoutLine: (line) => {
        appendFileSync(streamFile, `${line}\n`);
        reader.line(line);
      },
    });
    const { usage, answer } = reader.summary();
    if (answer) appendFileSync(input.logFile, `${answer}\n`);
    return { exitCode: result.exitCode, spawnError: result.spawnError, usage };
  }
}
