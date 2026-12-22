import { execFileSync } from 'node:child_process';
import { BUILD_FILE } from './registry.ts';

/** A source file behind a step, as committed at a run's base commit. */
export interface Source {
  /** Repository path. */
  path: string;
  content: string;
}

/** The adapter file of each executor. */
const EXECUTOR_FILES: Record<string, string> = {
  claude: 'factory/executors/claude.ts',
  stub: 'factory/executors/stub.ts',
};

/** `path` as committed in `sha`, or `null` when the commit or the file cannot be read. */
function show(repoRoot: string, sha: string | null, path: string): string | null {
  // Only a full SHA reaches git, so a tampered record cannot become an option or another revision.
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) return null;
  try {
    return execFileSync('git', ['show', `${sha}:${path}`], { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 });
  } catch {
    return null;
  }
}

/**
 * The file of one check of a component at `sha`; the file holds only that check. `null` for an unknown check id or
 * component, or when the commit cannot be read; no other version is ever returned instead.
 *
 * @example
 * checkSource(repoRoot, run.baseSha, 'button', 'focus-reachable')?.path;
 * // 'checker/components/button/checks/focus-reachable.mjs'
 */
export function checkSource(repoRoot: string, sha: string | null, component: string, checkId: string): Source | null {
  if (!/^[a-z][a-z0-9-]*$/.test(component) || !/^[a-z0-9-]+$/.test(checkId)) return null;
  const paths = checkId === 'build' ? [BUILD_FILE] : [`checker/components/${component}/checks/${checkId}.mjs`, `checker/lib/checks/${checkId}.mjs`];
  for (const path of paths) {
    const content = show(repoRoot, sha, path);
    if (content !== null) return { path, content };
  }
  return null;
}

/**
 * The adapter code of an executor at `sha`, or `null` for an unknown executor or an unreadable commit.
 *
 * @example
 * executorSource(repoRoot, run.baseSha, 'claude')?.path; // 'factory/executors/claude.ts'
 */
export function executorSource(repoRoot: string, sha: string | null, executor: string): Source | null {
  const path = Object.hasOwn(EXECUTOR_FILES, executor) ? EXECUTOR_FILES[executor] : undefined;
  const content = path ? show(repoRoot, sha, path) : null;
  return path && content !== null ? { path, content } : null;
}
