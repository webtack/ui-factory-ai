import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * The throwaway repository of one run. Its git directory lies beside the workspace, not inside it, so the
 * executor cannot write git configuration or hooks that the controller would then run.
 */
export interface Workspace {
  /** The files the executor works on. */
  dir: string;
  /** Git directory of the run, outside `dir`. */
  gitDir: string;
}

/** Runs git in `cwd` and returns trimmed stdout. */
function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).trim();
}

/** Runs git on the run's repository, naming both directories so that nothing in the workspace is trusted. */
const inRun = (ws: Workspace, args: string[]): string => git(ws.dir, [`--git-dir=${ws.gitDir}`, `--work-tree=${ws.dir}`, ...args]);

/** Commits the index as the factory controller and returns the new SHA. */
function commit(ws: Workspace, message: string): string {
  inRun(ws, [
    '-c', 'user.name=factory-controller',
    '-c', 'user.email=factory@localhost.invalid',
    '-c', 'commit.gpgsign=false',
    'commit', '-q', '--allow-empty', '--no-verify', '-m', message,
  ]);
  return inRun(ws, ['rev-parse', 'HEAD']);
}

/** Folder of the committed demo record, relative to the repository root (see `docs/README.md`). */
export const EVIDENCE_DIR = 'evidence';

/**
 * Uncommitted changes in `dir`, as `git status --porcelain` lines. Empty when the tree is clean.
 *
 * Changes under {@link EVIDENCE_DIR} are not reported: the demo rewrites that record, and its files are part of
 * neither the workspace nor the checker snapshot, which are both built from the commit.
 *
 * @example
 * dirtyFiles(repoRoot); // [] although `evidence/` was just re-recorded
 */
export function dirtyFiles(dir: string): string[] {
  return git(dir, ['status', '--porcelain', '--', '.', `:(exclude)${EVIDENCE_DIR}`]).split('\n').filter(Boolean);
}

/** Full SHA of `HEAD` in `dir`. */
export function headSha(dir: string): string {
  return git(dir, ['rev-parse', 'HEAD']);
}

/**
 * Turns the exported files into the run's repository: initialises it in `ws.gitDir`, commits the baseline and
 * links the controller's `node_modules` so that the project can build. The link and `dist/` are never committed.
 *
 * @returns the baseline commit SHA.
 * @example
 * const baseline = initWorkspaceRepo({ dir, gitDir }, repoRoot);
 */
export function initWorkspaceRepo(ws: Workspace, repoRoot: string): string {
  git(ws.dir, ['init', '-q', `--separate-git-dir=${ws.gitDir}`]);
  detachGit(ws);
  mkdirSync(join(ws.gitDir, 'info'), { recursive: true });
  appendFileSync(join(ws.gitDir, 'info', 'exclude'), '\n/node_modules\n/dist\n');
  inRun(ws, ['add', '-A', '-f']);
  const sha = commit(ws, 'factory: baseline');
  symlinkSync(join(resolve(repoRoot), 'node_modules'), join(ws.dir, 'node_modules'));
  return sha;
}

/**
 * Removes every `.git` entry below the workspace, so that the executor sees no repository and a repository
 * it created itself is never read by the controller. The `node_modules` link is not followed.
 */
export function detachGit(ws: Workspace): void {
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.name === '.git') rmSync(path, { recursive: true, force: true });
      else if (entry.isDirectory()) walk(path);
    }
  };
  walk(ws.dir);
}

/** Points `<workspace>/.git` at the run's repository; the checker reads the verified SHA through it. */
export function attachGit(ws: Workspace): void {
  detachGit(ws);
  writeFileSync(join(ws.dir, '.git'), `gitdir: ${ws.gitDir}\n`);
}

/**
 * Commits the component folder of an attempt. Everything the executor changed outside it is first restored from
 * the previous commit (which equals the baseline there), so only the component reaches the checker. The
 * controller, not the agent, creates the commit, so the SHA that every verdict is bound to comes from trusted
 * code. An attempt that changed nothing still gets an (empty) commit so that each attempt has its own SHA.
 *
 * @param folder component folder relative to the workspace, for example `src/button`.
 * @returns the new commit SHA.
 * @example
 * const sha = commitAttempt(ws, 'src/button', 2, 'run-2026…');
 */
export function commitAttempt(ws: Workspace, folder: string, attempt: number, runId: string): string {
  detachGit(ws);
  const outside = ['.', `:(exclude)${folder}`];
  inRun(ws, ['reset', '-q', 'HEAD']);
  inRun(ws, ['checkout', '-q', 'HEAD', '--', ...outside]);
  inRun(ws, ['clean', '-q', '-ffdx', '-e', '/node_modules', '--', ...outside]);
  // Forced, so that an ignore file written by the executor cannot leave a built file out of the commit.
  inRun(ws, ['add', '-A', '-f', '--', folder]);
  const sha = commit(ws, `factory(${runId}): attempt ${attempt}`);
  attachGit(ws);
  return sha;
}

/**
 * Whether the component differs between two commits in anything other than its `README.md`, which describes the
 * component and therefore does not count as carrying out an instruction.
 *
 * @example
 * componentChanged(ws, 'src/button', baseline, attemptSha); // false: nothing but the README was written
 */
export function componentChanged(ws: Workspace, folder: string, from: string, to: string): boolean {
  return inRun(ws, ['diff', '--name-only', from, to, '--', folder, `:(exclude)${folder}/README.md`]) !== '';
}

/** Unified diff between two commits (the attempt against the previous version). */
export function diffBetween(ws: Workspace, from: string, to: string): string {
  return execFileSync('git', [`--git-dir=${ws.gitDir}`, 'diff', '--binary', from, to], { cwd: ws.dir, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

/**
 * Diff between two commits that holds every line of each changed text file: the same change as
 * {@link diffBetween}, with a context no component file reaches. A binary file is only named.
 *
 * @example
 * fullDiffBetween(ws, previousSha, attemptSha); // all 100 lines of a file in which one line changed
 */
export function fullDiffBetween(ws: Workspace, from: string, to: string): string {
  return execFileSync('git', [
    '-c', 'core.quotePath=false', `--git-dir=${ws.gitDir}`, 'diff', '--unified=1000000',
    // The panel finds a file by its header, so the user's git configuration must not change its form.
    '--no-renames', '--no-color', '--no-ext-diff', '--no-textconv', '--src-prefix=a/', '--dst-prefix=b/', from, to,
  ], { cwd: ws.dir, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

/**
 * Writes the files of the component folder, as committed in `sha`, into `target`: the result of a run.
 *
 * @example
 * exportComponent(ws, sha, 'src/button', 'runs/run-1/component');
 */
export function exportComponent(ws: Workspace, sha: string, folder: string, target: string): void {
  const archive = execFileSync('git', [`--git-dir=${ws.gitDir}`, 'archive', `${sha}:${folder}`], { maxBuffer: 256 * 1024 * 1024 });
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  const untar = spawnSync('tar', ['-x', '-C', target], { input: archive });
  if (untar.status !== 0) throw new Error(`tar failed: ${untar.stderr.toString()}`);
}
