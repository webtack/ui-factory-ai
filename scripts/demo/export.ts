import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { EVIDENCE_DIR } from '../../factory/core/git.ts';

/** A local directory and the placeholder that stands for it in the exported record. */
export interface PathReplacement {
  path: string;
  placeholder: string;
}

/**
 * The local roots that must not appear in a committed record: the repository (`<repo>`), the temporary directory
 * (`<tmp>`) and the home directory (`<home>`), each also in its symlink-resolved form (on macOS the temporary
 * directory is reached both as `/var/…` and `/private/var/…`).
 *
 * @example
 * replaceLocalPaths(text, localPaths(repoRoot));
 */
export function localPaths(repoRoot: string): PathReplacement[] {
  const roots: [string, string][] = [[resolve(repoRoot), '<repo>'], [resolve(tmpdir()), '<tmp>'], [resolve(homedir()), '<home>']];
  return roots.flatMap(([path, placeholder]) => [...new Set([path, realpathSync(path)])].map((form) => ({ path: form, placeholder })));
}

/**
 * Replaces every occurrence of the local roots in `text`. The longest path goes first, so that a repository
 * inside the home directory becomes `<repo>` and not `<home>/…`. A root is not replaced where it is only the
 * beginning of a longer name (`/tmp` in `/tmpfiles`).
 *
 * @example
 * replaceLocalPaths('out: /home/me/ui/runs', [{ path: '/home/me/ui', placeholder: '<repo>' }]); // 'out: <repo>/runs'
 */
export function replaceLocalPaths(text: string, paths: PathReplacement[]): string {
  return [...paths]
    // A root that is the filesystem root itself (a `HOME=/` container) would replace every separator.
    .filter(({ path }) => path.length > 1)
    .sort((a, b) => b.path.length - a.path.length)
    .reduce((result, { path, placeholder }) => {
      const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return result.replace(new RegExp(`${escaped}(?![\\w-]|\\.\\w)`, 'g'), () => placeholder);
    }, text);
}

/** Rewrites every file below `dir` with the local roots replaced, leaving all other bytes as they are. */
function scrub(dir: string, paths: PathReplacement[]): void {
  // Files are read as latin1, which maps bytes one to one, so the paths are searched in the same form.
  const bytes = paths.map(({ path, placeholder }) => ({ path: Buffer.from(path).toString('latin1'), placeholder }));
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const text = readFileSync(file, 'latin1');
    const clean = replaceLocalPaths(text, bytes);
    if (clean !== text) writeFileSync(file, clean, 'latin1');
  }
}

/** Whether `path`, relative to a run directory, is a preview build (`attempts/<n>/preview`). */
const isPreview = (path: string): boolean => {
  const parts = path.split(sep);
  return parts.length === 3 && parts[0] === 'attempts' && parts[2] === 'preview';
};

/**
 * Replaces `evidence/` in the repository with a copy of a run directory, without the preview builds and with the
 * local paths replaced by placeholders. The copy is built under the git-ignored `.factory/` and renamed into
 * place, so a failure leaves the previous record. The run directory itself is not changed.
 *
 * @returns the path of `evidence/`.
 * @example
 * exportEvidence('.', 'runs/run-20261222-120758-b510af');
 */
export function exportEvidence(repoRoot: string, runDir: string): string {
  const root = resolve(repoRoot);
  const source = resolve(runDir);
  const target = join(root, EVIDENCE_DIR);
  const work = join(root, '.factory');
  mkdirSync(work, { recursive: true });
  const staging = mkdtempSync(join(work, 'evidence-'));
  try {
    const copy = join(staging, 'new');
    cpSync(source, copy, { recursive: true, filter: (from) => !isPreview(relative(source, from)) });
    scrub(copy, localPaths(root));
    const previous = join(staging, 'previous');
    const replacing = existsSync(target);
    if (replacing) renameSync(target, previous);
    try {
      renameSync(copy, target);
    } catch (error) {
      if (replacing) renameSync(previous, target);
      throw error;
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  return target;
}
