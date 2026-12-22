import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RequestedEdit } from '../executors/types.ts';

/** Name of the requested-edit records in an attempt's evidence directory. */
export const EDITS_FILE = 'edits.jsonl';

/** Most bytes of content (`old` and `new` together) kept for one step. */
export const EDIT_LIMIT_BYTES = 200 * 1024;

/** Most bytes of the executor's remark kept for one step; apart from {@link EDIT_LIMIT_BYTES}. */
export const REMARK_LIMIT_BYTES = 4 * 1024;

/** One line of `edits.jsonl`: what one edit or write step asked for. */
export interface EditRecord extends RequestedEdit {
  /** Number of the record within the attempt, from 1; the activity event names it. */
  edit: number;
  /** Path relative to the workspace. */
  path: string;
  /** True when `old` or `new` was shortened to fit {@link EDIT_LIMIT_BYTES}. */
  cut: boolean;
  /** True when `remark` was shortened to fit {@link REMARK_LIMIT_BYTES}; absent without a remark. */
  remarkCut?: boolean;
}

/** The start of `text` in at most `bytes` bytes of UTF-8, never ending inside a character. */
function head(text: string, bytes: number): string {
  const buffer = Buffer.from(text);
  if (buffer.length <= bytes) return text;
  let end = bytes;
  while (end > 0 && (buffer[end] & 0xc0) === 0x80) end--;
  return buffer.subarray(0, end).toString('utf8');
}

/**
 * Appends one requested edit to the attempt's evidence, cut to {@link EDIT_LIMIT_BYTES}. When both texts are
 * long, each keeps half; a short one leaves its share to the other. A remark is cut to
 * {@link REMARK_LIMIT_BYTES} on its own, so it never takes room from the content.
 *
 * @example
 * appendEdit('runs/run-1/attempts/1', 1, 'src/button/button.css', { old: 'blue', new: 'red' });
 */
export function appendEdit(attemptDir: string, edit: number, path: string, requested: RequestedEdit): void {
  const newBytes = Buffer.byteLength(requested.new);
  const old = requested.old === null ? null : head(requested.old, Math.max(EDIT_LIMIT_BYTES / 2, EDIT_LIMIT_BYTES - newBytes));
  const written = head(requested.new, EDIT_LIMIT_BYTES - Buffer.byteLength(old ?? ''));
  const record: EditRecord = { edit, path, old, new: written, cut: old !== requested.old || written !== requested.new };
  if (requested.remark !== undefined) {
    record.remark = head(requested.remark, REMARK_LIMIT_BYTES);
    record.remarkCut = record.remark !== requested.remark;
  }
  appendFileSync(join(attemptDir, EDITS_FILE), `${JSON.stringify(record)}\n`);
}

/**
 * The record number `edit` of an attempt, or `null` when there is none.
 *
 * @example
 * readEdit('runs/run-1/attempts/1', 1)?.path; // 'src/button/button.css'
 */
export function readEdit(attemptDir: string, edit: number): EditRecord | null {
  const file = join(attemptDir, EDITS_FILE);
  if (!existsSync(file)) return null;
  const records = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as EditRecord);
  return records.find((r) => r.edit === edit) ?? null;
}
