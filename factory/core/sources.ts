import { execFileSync } from 'node:child_process';
import { BUILD_FILE, SHARED_FILE } from './registry.ts';

/** A source file behind a step, as committed at a run's base commit. */
export interface Source {
  /** Repository path. */
  path: string;
  content: string;
  /** First and last line (from 1) of the block that performs the step; `null` when it was not located. */
  range: { start: number; end: number } | null;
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

const indent = (line: string): number => line.length - line.trimStart().length;

/**
 * The lines of one check in a checker source: from the `{` line above its `id:` to the closing brace at the same
 * indentation; for `build`, the `runBuild` function. `null` when the source does not have that shape.
 *
 * @example
 * locateCheck("[\n  {\n    id: 'one',\n  },\n]", 'one'); // { start: 2, end: 4 }
 */
export function locateCheck(content: string, checkId: string): Source['range'] {
  const lines = content.split('\n');
  let start: number;
  if (checkId === 'build') {
    start = lines.findIndex((l) => /^export (async )?function runBuild\b/.test(l));
  } else {
    const id = lines.findIndex((l) => l.trim().startsWith(`id: '${checkId}',`));
    start = id;
    while (start >= 0 && lines[start].trim() !== '{') start--;
  }
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && indent(l) === indent(lines[start]) && l.trimStart().startsWith('}'));
  return end < 0 ? null : { start: start + 1, end: end + 1 };
}

/**
 * The file that defines a check of a component at `sha`, with the check's lines. `null` for an unknown check id or
 * component, or when the commit cannot be read; no other version is ever returned instead.
 *
 * @example
 * checkSource(repoRoot, run.baseSha, 'button', 'focus-reachable')?.path; // 'checker/components/button/checks.mjs'
 */
export function checkSource(repoRoot: string, sha: string | null, component: string, checkId: string): Source | null {
  if (!/^[a-z][a-z0-9-]*$/.test(component) || !/^[a-z0-9-]+$/.test(checkId)) return null;
  const paths = checkId === 'build' ? [BUILD_FILE] : [`checker/components/${component}/checks.mjs`, SHARED_FILE];
  for (const path of paths) {
    const content = show(repoRoot, sha, path);
    if (content === null) continue;
    if (checkId === 'build' || content.includes(`id: '${checkId}'`)) return { path, content, range: locateCheck(content, checkId) };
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
  return path && content !== null ? { path, content, range: null } : null;
}
