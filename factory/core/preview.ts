import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Copies the demo build the checker produced (`<workspace>/dist`) into the attempt's evidence
 * directory, so the panel can preview exactly the code that was checked, after the workspace is gone.
 *
 * @returns true when a build with an `index.html` existed and was copied.
 * @example
 * capturePreview(workspaceDir, 'runs/run-1/attempts/1');
 */
export function capturePreview(workspaceDir: string, attemptDir: string): boolean {
  const dist = join(workspaceDir, 'dist');
  if (!existsSync(join(dist, 'index.html'))) return false;
  const target = join(attemptDir, 'preview');
  rmSync(target, { recursive: true, force: true });
  cpSync(dist, target, { recursive: true });
  return true;
}

/**
 * Directory of the newest attempt preview of a run, or `null` when no attempt has one.
 *
 * @param attemptNumbers attempt numbers of the run.
 */
export function latestPreviewDir(runDir: string, attemptNumbers: number[]): string | null {
  for (const n of [...attemptNumbers].sort((a, b) => b - a)) {
    const dir = join(runDir, 'attempts', String(n), 'preview');
    if (existsSync(join(dir, 'index.html'))) return dir;
  }
  return null;
}
