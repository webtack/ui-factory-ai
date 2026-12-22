import { isAbsolute, relative, resolve, sep } from 'node:path';
import type { ExecutorActivity, ExecutorUsage, RequestedEdit, TokenUsage } from './types.ts';

/**
 * Reads the `--output-format stream-json` output of Claude Code (checked against 2.1.355; a sample is in
 * `fixtures/claude-stream.jsonl`). The format belongs to the CLI and may change, so anything that is not
 * understood is ignored: it produces no activity and leaves the usage `unknown`.
 *
 * Used from the stream: `tool_use` blocks of `assistant` messages (the file actions and the requested edits), their `text` and
 * `thinking` blocks (the remark kept with a requested edit), and the final `result` message (`total_cost_usd`, `usage`, `result`).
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

/** The change an `Edit` or `Write` call asked for, or `undefined` for other tools and unreadable input. */
function requestedEdit(tool: unknown, input: Record<string, unknown>): RequestedEdit | undefined {
  if (tool === 'Write') return typeof input.content === 'string' ? { old: null, new: input.content } : undefined;
  if (tool !== 'Edit' || typeof input.old_string !== 'string' || typeof input.new_string !== 'string') return undefined;
  return { old: input.old_string, new: input.new_string };
}

/** The message of a `text` or `thinking` block, or `undefined` for other blocks and blank ones. */
function messageOf(block: Record<string, unknown>): string | undefined {
  const text = block.type === 'text' ? block.text : block.type === 'thinking' ? block.thinking : undefined;
  return typeof text === 'string' && text.trim() ? text : undefined;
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
  // The latest message; it stays current until the next one, so edits made in one go share it.
  let remark: string | undefined;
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
        if (!isObject(block)) continue;
        remark = messageOf(block) ?? remark;
        if (block.type !== 'tool_use') continue;
        const action = Object.hasOwn(ACTIONS, String(block.name)) ? ACTIONS[String(block.name)] : undefined;
        if (!action) continue;
        const input = isObject(block.input) ? block.input : {};
        const path = insideWorkspace(workspaceDir, input.file_path ?? input.path);
        // Content of a path outside the workspace is never passed on.
        const requested = path === null ? undefined : requestedEdit(block.name, input);
        onActivity?.({ action, path, ...(requested ? { requested: { ...requested, ...(remark ? { remark } : {}) } } : {}) });
      }
    },
    /** What was reported so far. */
    summary: (): StreamSummary => summary,
  };
}
