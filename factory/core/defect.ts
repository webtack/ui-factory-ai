/**
 * The seeded defect: the files of a defective version kept on a branch, applied to an executor workspace.
 * Used by the demo (`scripts/demo/`) and by the factory's seeded defect mode (`--seed-defect`), so that both
 * inject the same thing. The defect is written by hand on that branch; it is never an agent's mistake.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The branch that holds the defective version. */
export const DEFECT_REF = 'demo/defect';

/** Which defective version is injected. */
export interface SeededDefect {
  ref: string;
  /** Commit the ref pointed to when it was resolved. */
  sha: string;
}

const git = (cwd: string, args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/**
 * Resolves the defective version to its commit.
 *
 * @throws {Error} when `ref` does not exist in the repository; the message says how to fetch it.
 * @example
 * resolveDefect('.', DEFECT_REF).sha;
 */
export function resolveDefect(repoRoot: string, ref: string): SeededDefect {
  try {
    return { ref, sha: git(repoRoot, ['rev-parse', '--verify', `${ref}^{commit}`]) };
  } catch {
    throw new Error(`The defective version "${ref}" does not exist in ${repoRoot}. Fetch the branch first: git fetch origin ${ref}:${ref} (see docs/README.md).`);
  }
}

/**
 * The files the defective version itself changed: its diff from the merge base with `baseSha`. Only these are
 * ever applied.
 *
 * @throws {Error} when it changes the checker or a dependency manifest, or changes nothing.
 * @example
 * defectFiles('.', headSha('.'), defect.sha); // ['src/button/Button.tsx']
 */
export function defectFiles(repoRoot: string, baseSha: string, defectSha: string): string[] {
  const mergeBase = git(repoRoot, ['merge-base', baseSha, defectSha]);
  const changed = git(repoRoot, ['diff', '--name-only', '-z', mergeBase, defectSha]).split('\0').filter(Boolean);
  const forbidden = changed.filter((f) => f.startsWith('checker/') || f === 'package.json' || f === 'package-lock.json');
  if (forbidden.length) throw new Error(`The defective version changes protected files: ${forbidden.join(', ')}.`);
  if (!changed.length) throw new Error('The defective version does not change any file.');
  return changed;
}

/**
 * Writes `files` as they are in `sha` into the workspace; a file that does not exist there is removed. Files are
 * taken whole, so the defective branch must be kept in step with `HEAD` for them.
 *
 * @example
 * applyVersion('.', defect.sha, files, input.workspaceDir);
 */
export function applyVersion(repoRoot: string, sha: string, files: string[], workspaceDir: string): void {
  for (const file of files) {
    const target = join(workspaceDir, file);
    let content: Buffer | null = null;
    try {
      content = execFileSync('git', ['show', `${sha}:${file}`], { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch {
      content = null; // the file does not exist in that version
    }
    if (content === null) rmSync(target, { force: true });
    else {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
  }
}
