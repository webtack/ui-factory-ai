import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Runs git in `cwd` and returns trimmed stdout. */
function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).trim();
}

/** Uncommitted changes in `dir`, as `git status --porcelain` lines. Empty when the tree is clean. */
export function dirtyFiles(dir: string): string[] {
  return git(dir, ['status', '--porcelain']).split('\n').filter(Boolean);
}

/** Full SHA of `HEAD` in `dir`. */
export function headSha(dir: string): string {
  return git(dir, ['rev-parse', 'HEAD']);
}

/**
 * Prepares a fresh workspace for attempts: creates the run branch `factory/<run-id>` and links the
 * controller's `node_modules` so that the project can build. The link is excluded from commits.
 */
export function prepareWorkspace(workspaceDir: string, repoRoot: string, branch: string): void {
  git(workspaceDir, ['checkout', '-q', '-b', branch]);
  const exclude = resolve(workspaceDir, git(workspaceDir, ['rev-parse', '--git-path', 'info/exclude']));
  appendFileSync(exclude, '\nnode_modules\n');
  const link = join(workspaceDir, 'node_modules');
  if (!existsSync(link)) symlinkSync(join(resolve(repoRoot), 'node_modules'), link);
}

/**
 * Commits the executor's changes to the run branch. The controller, not the agent, creates the
 * commit, so the SHA that every verdict is bound to comes from trusted code. An attempt that changed
 * nothing still gets an (empty) commit so that each attempt has its own SHA.
 *
 * @returns the new commit SHA.
 * @example
 * const sha = commitAttempt(workspace, 2, 'run-2026…');
 */
export function commitAttempt(workspaceDir: string, attempt: number, runId: string): string {
  git(workspaceDir, ['add', '-A']);
  git(workspaceDir, [
    '-c', 'user.name=factory-controller',
    '-c', 'user.email=factory@localhost.invalid',
    '-c', 'commit.gpgsign=false',
    'commit', '-q', '--allow-empty', '--no-verify', '-m', `factory(${runId}): attempt ${attempt}`,
  ]);
  return headSha(workspaceDir);
}

/**
 * Whether two commits differ anywhere outside `checker/`, which the executor's workspace does not have.
 *
 * @example
 * changedOutsideChecker(workspace, baseSha, attemptSha); // false: the executor changed no file
 */
export function changedOutsideChecker(dir: string, from: string, to: string): boolean {
  return git(dir, ['diff', '--name-only', from, to, '--', '.', ':(exclude)checker']) !== '';
}

/** Unified diff between two commits (the attempt against the previous version). */
export function diffBetween(dir: string, from: string, to: string): string {
  return execFileSync('git', ['diff', '--binary', from, to], { cwd: dir, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}
