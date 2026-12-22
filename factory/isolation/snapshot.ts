import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createManifest, type Manifest } from './manifest.ts';

/** A created snapshot. */
export interface Snapshot {
  /** Full commit SHA the checker was exported from. */
  sha: string;
  /** Directory that holds the exported checker files (`.../<sha>/checker`). */
  snapshotDir: string;
  /** Path of the stored manifest, beside the snapshot directory. */
  manifestPath: string;
  manifest: Manifest;
}

const git = (cwd: string, args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** Directory that holds everything for one pinned SHA: `<repo>/.factory/snapshots/<sha>`. */
export const snapshotRoot = (repoRoot: string, sha: string): string =>
  join(resolve(repoRoot), '.factory', 'snapshots', sha);

/** Removes write permission from `path` and everything below it (children first). */
function makeReadOnly(path: string): void {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) for (const name of readdirSync(path)) makeReadOnly(join(path, name));
  chmodSync(path, stat.mode & ~0o222);
}

/** Restores owner write permission below `path` so that it can be deleted. */
function makeWritable(path: string): void {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) return;
  chmodSync(path, stat.mode | 0o200);
  if (stat.isDirectory()) for (const name of readdirSync(path)) makeWritable(join(path, name));
}

/**
 * Exports `checker/` from the pinned commit into a read-only snapshot and stores its manifest.
 *
 * The snapshot lives inside the controller's checkout (git-ignored `.factory/`), so the checker still
 * resolves its dependencies from the shared root `node_modules`. The root `package.json` and lockfile
 * must equal the pinned commit's versions, otherwise the manifest would not describe the pinned state.
 *
 * Same-user `chmod` is bypassable; the manifest is what makes tampering visible.
 *
 * @throws when the SHA is unknown, the snapshot already exists, or the working copy of
 *   `package.json` / `package-lock.json` differs from the pinned commit.
 * @example
 * const snap = createSnapshot({ repoRoot: '.', sha: 'HEAD' });
 * console.log(snap.manifest.rootHash);
 */
export function createSnapshot({ repoRoot, sha }: { repoRoot: string; sha: string }): Snapshot {
  const root = resolve(repoRoot);
  const full = git(root, ['rev-parse', '--verify', `${sha}^{commit}`]);
  for (const file of ['package.json', 'package-lock.json']) {
    const pinned = execFileSync('git', ['show', `${full}:${file}`], { cwd: root, maxBuffer: 64 * 1024 * 1024 });
    if (!pinned.equals(readFileSync(join(root, file)))) {
      throw new Error(`${file} differs from commit ${full}; commit or restore it before creating a snapshot.`);
    }
  }
  const base = snapshotRoot(root, full);
  if (existsSync(base)) throw new Error(`Snapshot ${base} already exists; snapshots are immutable.`);
  mkdirSync(base, { recursive: true });
  try {
    const archive = execFileSync('git', ['archive', full, 'checker'], { cwd: root, maxBuffer: 256 * 1024 * 1024 });
    const untar = spawnSync('tar', ['-x', '-C', base], { input: archive });
    if (untar.status !== 0) throw new Error(`tar failed: ${untar.stderr.toString()}`);
    const snapshotDir = join(base, 'checker');
    const manifest = createManifest({ snapshotDir, repoRoot: root });
    const manifestPath = join(base, 'manifest.json');
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    makeReadOnly(snapshotDir);
    makeReadOnly(manifestPath);
    makeReadOnly(base);
    return { sha: full, snapshotDir, manifestPath, manifest };
  } catch (error) {
    removeSnapshot(root, full);
    throw error;
  }
}

/**
 * Deletes a snapshot (restores permissions first). `createSnapshot` calls it to discard a half-created
 * snapshot, and tests call it to clean up. Nothing removes a snapshot after a run, so there is one per
 * commit that a snapshot was created for.
 */
export function removeSnapshot(repoRoot: string, sha: string): void {
  const base = snapshotRoot(repoRoot, sha);
  if (existsSync(base)) {
    makeWritable(base);
    rmSync(base, { recursive: true, force: true });
  }
}

/** Reads the manifest stored beside a snapshot. */
export function readStoredManifest(repoRoot: string, sha: string): Manifest {
  return JSON.parse(readFileSync(join(snapshotRoot(repoRoot, sha), 'manifest.json'), 'utf8')) as Manifest;
}

/**
 * Creates the executor workspace: a plain folder with only the listed paths of commit `sha`. The checker, the
 * factory, the specs and the documentation are simply absent from what the executor can see.
 *
 * @param paths repository paths to export; each must exist in the commit.
 * @example
 * createWorkspace({ repoRoot: '.', sha, workspaceDir: '/tmp/run-1/workspace', paths: ['package.json', 'demo', 'src/button'] });
 */
export function createWorkspace({ repoRoot, sha, workspaceDir, paths }: { repoRoot: string; sha: string; workspaceDir: string; paths: string[] }): string {
  const dir = resolve(workspaceDir);
  const archive = execFileSync('git', ['archive', sha, '--', ...paths], { cwd: resolve(repoRoot), maxBuffer: 256 * 1024 * 1024 });
  mkdirSync(dir, { recursive: true });
  const untar = spawnSync('tar', ['-x', '-C', dir], { input: archive });
  if (untar.status !== 0) throw new Error(`tar failed: ${untar.stderr.toString()}`);
  return dir;
}
