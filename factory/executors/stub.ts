import { appendFileSync } from 'node:fs';
import type { Executor, ExecutorInput, ExecutorResult } from './types.ts';

/** A scripted edit step: receives the input and may change files in `input.workspaceDir`. */
export type StubScript = (input: ExecutorInput) => void | Promise<void>;

/**
 * Deterministic executor for tests and demos. It calls no model, so it cannot follow the card's instruction.
 * It only runs the given script, which chooses the file edits per attempt. Without a script the workspace stays
 * unchanged, so the checker verifies the base commit as it is.
 *
 * @example
 * const stub = new StubExecutor((input) => {
 *   if (input.attempt === 2) writeFileSync(join(input.workspaceDir, 'src/button/Button.tsx'), fixed);
 * });
 */
export class StubExecutor implements Executor {
  readonly name = 'stub';
  private readonly script: StubScript;

  constructor(script: StubScript = () => {}) {
    this.script = script;
  }

  async run(input: ExecutorInput): Promise<ExecutorResult> {
    appendFileSync(input.logFile, `stub executor, attempt ${input.attempt}; no model is called\n`);
    await this.script(input);
    return { exitCode: 0, spawnError: null, usage: { status: 'no-model' } };
  }
}
