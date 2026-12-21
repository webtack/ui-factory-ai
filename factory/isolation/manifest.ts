import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Integrity manifest of the checker snapshot.
 *
 * The manifest is a sorted list of `(path, sha256)` pairs plus a root hash over that list. It covers
 * the snapshot files, the root `package.json`, `package-lock.json` and the installed `package.json`
 * of every checker dependency. It does NOT cover browser binaries, the Node runtime or the operating
 * system, and it detects tampering after the fact; it does not prevent it.
 */

/** Packages whose installed manifest is hashed, because the checker resolves them from the root `node_modules`. */
export const CHECKER_DEPENDENCIES = [
  '@playwright/test',
  'playwright',
  'playwright-core',
  '@axe-core/playwright',
  'axe-core',
] as const;

/** One hashed file. `path` is POSIX-style and prefixed by its origin (`snapshot/`, `root/`, `deps/`). */
export interface ManifestEntry {
  path: string;
  sha256: string;
}

/** A manifest: sorted entries and the hash over them. */
export interface Manifest {
  entries: ManifestEntry[];
  rootHash: string;
}

/** Where the manifest reads its files from. */
export interface ManifestInput {
  /** Directory that holds the exported `checker/` files. */
  snapshotDir: string;
  /** Checkout whose root `package.json`, lockfile and `node_modules` the checker uses. */
  repoRoot: string;
}

/** Outcome of comparing the current files with a stored manifest. */
export interface VerificationResult {
  ok: boolean;
  /** Root hash computed from the current files. */
  rootHash: string;
  modified: string[];
  added: string[];
  removed: string[];
}

/** Thrown when the computed root hash differs from the human-approved one. */
export class DigestMismatchError extends Error {
  readonly approved: string;
  readonly computed: string;

  constructor(approved: string, computed: string) {
    super(`Checker digest mismatch: approved ${approved}, computed ${computed}. The run does not start.`);
    this.name = 'DigestMismatchError';
    this.approved = approved;
    this.computed = computed;
  }
}

const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');

/** Lists regular files and symlinks below `dir`, as POSIX paths relative to it. Empty directories are not listed. */
function listFiles(dir: string): string[] {
  const found: string[] = [];
  const walk = (current: string): void => {
    for (const name of readdirSync(current)) {
      const full = join(current, name);
      const stat = lstatSync(full);
      if (stat.isDirectory()) walk(full);
      else found.push(relative(dir, full).split(sep).join('/'));
    }
  };
  walk(dir);
  return found;
}

/** Hashes a file; a symlink is hashed by its target string so that it is never followed out of the tree. */
function hashFile(full: string): string {
  return lstatSync(full).isSymbolicLink()
    ? sha256(`symlink:${readlinkSync(full)}`)
    : sha256(readFileSync(full));
}

/** Computes the root hash over sorted entries. */
function rootHashOf(entries: ManifestEntry[]): string {
  return sha256(entries.map((e) => `${e.sha256}  ${e.path}\n`).join(''));
}

/**
 * Builds a manifest from the current state of the files.
 *
 * @example
 * const manifest = createManifest({ snapshotDir: '.factory/snapshots/<sha>/checker', repoRoot: '.' });
 * console.log(manifest.rootHash);
 */
export function createManifest({ snapshotDir, repoRoot }: ManifestInput): Manifest {
  const entries: ManifestEntry[] = [];
  for (const rel of listFiles(snapshotDir)) {
    entries.push({ path: `snapshot/${rel}`, sha256: hashFile(join(snapshotDir, rel)) });
  }
  for (const file of ['package.json', 'package-lock.json']) {
    entries.push({ path: `root/${file}`, sha256: hashFile(join(repoRoot, file)) });
  }
  for (const dep of CHECKER_DEPENDENCIES) {
    entries.push({
      path: `deps/${dep}/package.json`,
      sha256: hashFile(join(repoRoot, 'node_modules', dep, 'package.json')),
    });
  }
  entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { entries, rootHash: rootHashOf(entries) };
}

/**
 * Recomputes the manifest and reports every file that was modified, added or removed
 * compared with `expected`.
 *
 * @example
 * const result = verifyManifest(stored, input);
 * if (!result.ok) console.error(result.modified, result.added, result.removed);
 */
export function verifyManifest(expected: Manifest, input: ManifestInput): VerificationResult {
  const current = createManifest(input);
  const before = new Map(expected.entries.map((e) => [e.path, e.sha256]));
  const after = new Map(current.entries.map((e) => [e.path, e.sha256]));
  const modified = [...after].filter(([p, h]) => before.has(p) && before.get(p) !== h).map(([p]) => p);
  const added = [...after.keys()].filter((p) => !before.has(p));
  const removed = [...before.keys()].filter((p) => !after.has(p));
  const ok = modified.length === 0 && added.length === 0 && removed.length === 0 && current.rootHash === expected.rootHash;
  return { ok, rootHash: current.rootHash, modified, added, removed };
}

/**
 * Refuses to continue unless the computed root hash equals the digest a human approved.
 * The approved digest is never updated here: a new checker version needs a new approval.
 *
 * @throws {DigestMismatchError} when the hashes differ.
 * @example
 * assertApprovedDigest(manifest.rootHash, process.env.CHECKER_DIGEST ?? '');
 */
export function assertApprovedDigest(computed: string, approved: string): void {
  if (computed !== approved) throw new DigestMismatchError(approved, computed);
}
