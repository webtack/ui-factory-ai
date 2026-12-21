/** One file of a unified diff with its line counts. */
export interface DiffFile {
  /** Path after the change (the new name for a rename). */
  path: string;
  /** Previous path of a renamed file; `undefined` otherwise. */
  renamedFrom?: string;
  /** True for a binary change; no line counts are given for it. */
  binary: boolean;
  /** Added lines (`undefined` for a binary or a rename without content changes). */
  added?: number;
  /** Removed lines (`undefined` for a binary or a rename without content changes). */
  removed?: number;
}

/**
 * Summarises a unified diff (as written by `git diff`) as the list of files it changes with their added and
 * removed line counts. The `---` / `+++` header lines are not counted. Binary changes are listed without
 * counts, and a pure rename (no hunk) is listed with its previous name and without counts.
 *
 * @param diff The text of a `diff.patch`; an empty string gives an empty list.
 * @returns the files in the order of the diff.
 * @example
 * summarizeDiff('diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ b/x.ts\n@@ -1 +1,2 @@\n-a\n+b\n+c\n');
 * // [{ path: 'x.ts', binary: false, added: 2, removed: 1 }]
 */
export function summarizeDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let current: DiffFile | null = null;
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      // `diff --git a/<old> b/<new>`: paths with spaces are ambiguous, so the new path is read after the
      // last " b/" and a rename header, when present, overrides it below.
      const at = line.lastIndexOf(' b/');
      current = { path: at >= 0 ? line.slice(at + 3) : line.slice('diff --git '.length), binary: false };
      files.push(current);
      inHunk = false;
    } else if (!current) {
      continue;
    } else if (!inHunk && line.startsWith('rename from ')) {
      current.renamedFrom = line.slice('rename from '.length);
    } else if (!inHunk && line.startsWith('rename to ')) {
      current.path = line.slice('rename to '.length);
    } else if (!inHunk && (line.startsWith('Binary files ') || line === 'GIT binary patch')) {
      current.binary = true;
    } else if (line.startsWith('@@')) {
      inHunk = true;
      if (!current.binary) {
        current.added ??= 0;
        current.removed ??= 0;
      }
    } else if (inHunk && !current.binary) {
      if (line.startsWith('+')) current.added = (current.added ?? 0) + 1;
      else if (line.startsWith('-')) current.removed = (current.removed ?? 0) + 1;
    }
  }
  return files;
}

/** Paths under this prefix belong to the checker, not to the executor. */
const CHECKER_PREFIX = 'checker/';

/**
 * The files of a diff that the executor changed: every file except those under `checker/`. The executor's
 * workspace has no `checker/` folder, so the diff against the base commit lists the whole checker as removed;
 * those entries are not executor changes. Only this list is filtered: the diff text and `diff.patch` stay
 * complete. A rename counts when its new or its previous path is outside `checker/`.
 *
 * @param files The result of {@link summarizeDiff}.
 * @returns the files the executor owns, in the order of the diff.
 * @example
 * executorChanges(summarizeDiff(diffText));
 * // diff with removed checker/run.mjs and changed demo/params.ts -> [{ path: 'demo/params.ts', ... }]
 */
export function executorChanges(files: DiffFile[]): DiffFile[] {
  return files.filter((f) => !f.path.startsWith(CHECKER_PREFIX) || (f.renamedFrom !== undefined && !f.renamedFrom.startsWith(CHECKER_PREFIX)));
}
