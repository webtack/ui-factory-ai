import { isAbsolute, relative, resolve, sep } from 'node:path';
import type { ExecutorActivity, ExecutorUsage, TokenUsage } from './types.ts';

/**
 * Reads the `--output-format stream-json` output of Claude Code (checked against 2.1.355; a sample is in
 * `fixtures/claude-stream.jsonl`). The format belongs to the CLI and may change, so anything that is not
 * understood is ignored: it produces no activity and leaves the usage `unknown`.
 *
 * Used from the stream: `tool_use` blocks of `assistant` messages (the file actions), and the final `result`
 * message (`total_cost_usd`, `usage`, `result`).
 */

/** Tool name to action; other tools are not file actions. */
const ACTIONS: Record<string, ExecutorActivity['action']> = {
  Read: 'read',
  Glob: 'search',
  Grep: 'search',
  Edit: 'edit',
  Write: 'edit',
};

/** What the stream said by the time the process ended. */
export interface StreamSummary {
  usage: ExecutorUsage;
  /** The final answer, or `result: <subtype>` when the CLI ended without one; `null` before a result. */
  answer: string | null;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);

/** The path relative to the workspace, or `null` when it is missing or leads outside. */
function insideWorkspace(workspaceDir: string, path: unknown): string | null {
  if (typeof path !== 'string' || !path) return null;
  const inside = relative(resolve(workspaceDir), resolve(workspaceDir, path));
  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) return null;
  return inside ? inside.split(sep).join('/') : '.';
}

/** Cost and token counts of a `result` message; `unknown` when it names no cost. */
function usageOf(result: Record<string, unknown>): ExecutorUsage {
  const costUsd = count(result.total_cost_usd);
  if (costUsd === null) return { status: 'unknown' };
  const usage = isObject(result.usage) ? result.usage : {};
  const tokens: TokenUsage = {
    input: count(usage.input_tokens),
    output: count(usage.output_tokens),
    cacheRead: count(usage.cache_read_input_tokens),
    cacheWrite: count(usage.cache_creation_input_tokens),
  };
  return { status: 'reported', costUsd, tokens };
}

/**
 * Creates a reader for one attempt: feed it the output line by line, then ask for the summary.
 *
 * @example
 * const reader = createStreamReader('/tmp/ws', (a) => console.log(a.action, a.path));
 * reader.line('{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Read","input":{"file_path":"/tmp/ws/a.css"}}]}}'); // read a.css
 * reader.summary().usage; // { status: 'unknown' } until the result message arrives
 */
export function createStreamReader(workspaceDir: string, onActivity?: (activity: ExecutorActivity) => void) {
  let summary: StreamSummary = { usage: { status: 'unknown' }, answer: null };
  return {
    /** Takes one output line. */
    line(line: string): void {
      let message: unknown;
      try {
        message = JSON.parse(line);
      } catch {
        return;
      }
      if (!isObject(message)) return;
      if (message.type === 'result') {
        const answer = typeof message.result === 'string' ? message.result : typeof message.subtype === 'string' ? `result: ${message.subtype}` : null;
        summary = { usage: usageOf(message), answer };
        return;
      }
      if (message.type !== 'assistant' || !isObject(message.message) || !Array.isArray(message.message.content)) return;
      for (const block of message.message.content) {
        if (!isObject(block) || block.type !== 'tool_use') continue;
        const action = Object.hasOwn(ACTIONS, String(block.name)) ? ACTIONS[String(block.name)] : undefined;
        if (!action) continue;
        const input = isObject(block.input) ? block.input : {};
        onActivity?.({ action, path: insideWorkspace(workspaceDir, input.file_path ?? input.path) });
      }
    },
    /** What was reported so far. */
    summary: (): StreamSummary => summary,
  };
}
