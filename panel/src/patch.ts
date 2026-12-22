/** Reading of `full.patch`: a git diff that holds every line of each changed text file. */

/** One line of a changed file: ` ` unchanged, `-` removed, `+` added. */
export interface PatchLine {
  mark: ' ' | '-' | '+';
  text: string;
}

/** What a patch records for one file. A binary file has no lines. */
export interface PatchFile {
  binary: boolean;
  lines: PatchLine[];
}

/**
 * The part of a patch about `path`, or `null` when the patch does not change that file. File headers come before
 * the first hunk, so their `+++` / `---` are never read as changes.
 *
 * @example
 * fileInPatch(patch, 'src/button/button.css')?.lines; // [{ mark: ' ', text: '.button {' }, …]
 */
export function fileInPatch(patch: string, path: string): PatchFile | null {
  const header = `diff --git a/${path} b/${path}`;
  const section = patch.split(/^(?=diff --git )/m).find((part) => part.split('\n', 1)[0] === header);
  if (section === undefined) return null;
  const rows = section.replace(/\n$/, '').split('\n');
  const hunk = rows.findIndex((row) => row.startsWith('@@'));
  if (hunk === -1) return { binary: rows.some((row) => row.startsWith('Binary files ')), lines: [] };
  const lines = rows.slice(hunk + 1).flatMap((row): PatchLine[] => {
    const mark = row[0];
    // Skips further hunk headers and `\ No newline at end of file`.
    return mark === ' ' || mark === '-' || mark === '+' ? [{ mark, text: row.slice(1) }] : [];
  });
  return { binary: false, lines };
}
