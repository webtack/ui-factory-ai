import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Executor, ExecutorInput, ExecutorResult } from './types.ts';

/** A scripted edit step: receives the input and may change files in `input.workspaceDir`. */
export type StubScript = (input: ExecutorInput) => void | Promise<void>;

/** The workspace file the demo page reads its params from. */
export const DEMO_PARAMS_FILE = 'demo/params.ts';

/** The `DEFAULT_PARAMS` declaration of the demo params file, up to its closing `};`. */
const DEFAULT_PARAMS_DECLARATION = /export const DEFAULT_PARAMS: DemoParams = \{[^}]*\};/;

/**
 * Rewrites the `DEFAULT_PARAMS` literal of the demo params file with the given params.
 *
 * @returns the new file content, or `null` when the declaration is not found.
 * @example
 * rewriteDefaultParams(source, { text: 'Pay', background: '#b00020', color: '#ffd60a', size: 'small' });
 */
export function rewriteDefaultParams(source: string, params: Record<string, string>): string | null {
  if (!DEFAULT_PARAMS_DECLARATION.test(source)) return null;
  // Single quotes, as the file is written, so params equal to the defaults leave the file byte-identical.
  const quote = (value: string): string => `'${value.replace(/[\\']/g, '\\$&').replace(/\n/g, '\\n')}'`;
  const literal = `{ ${Object.entries(params).map(([name, value]) => `${name}: ${quote(value)}`).join(', ')} }`;
  return source.replace(DEFAULT_PARAMS_DECLARATION, () => `export const DEFAULT_PARAMS: DemoParams = ${literal};`);
}

/**
 * Deterministic executor for tests and demos. It calls no model. It first applies the card params to the
 * workspace by rewriting `DEFAULT_PARAMS` in `demo/params.ts` (the file a real executor edits; nothing
 * happens for a card without params), then runs the given script, which chooses further file edits per
 * attempt and may overwrite the result to simulate an executor that ignores the order. With no params and
 * no script the workspace stays unchanged, so the checker verifies the base commit as it is.
 *
 * A missing params file or declaration gives `spawnError`, so the run becomes `environment-error`.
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
    const spawnError = this.applyParams(input);
    if (spawnError) return { exitCode: null, spawnError };
    await this.script(input);
    return { exitCode: 0, spawnError: null };
  }

  /** Writes `input.params` into the workspace when they are given and differ from the file; returns an error text or `null`. */
  private applyParams(input: ExecutorInput): string | null {
    if (Object.keys(input.params ?? {}).length === 0) return null;
    const file = join(input.workspaceDir, DEMO_PARAMS_FILE);
    if (!existsSync(file)) return `stub cannot apply params: ${DEMO_PARAMS_FILE} not found in the workspace`;
    const source = readFileSync(file, 'utf8');
    const next = rewriteDefaultParams(source, input.params);
    if (next === null) return `stub cannot apply params: DEFAULT_PARAMS declaration not found in ${DEMO_PARAMS_FILE}`;
    if (next !== source) {
      writeFileSync(file, next);
      appendFileSync(input.logFile, `stub applied params to ${DEMO_PARAMS_FILE}: ${JSON.stringify(input.params)}\n`);
    }
    return null;
  }
}
