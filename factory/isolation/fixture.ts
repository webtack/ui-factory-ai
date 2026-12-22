import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** A throw-away git repository that holds a copy of the real checker. */
export interface FixtureRepo {
  dir: string;
  sha: string;
}

/**
 * Creates a temporary git repo with the project's `checker/`, demo stand, button, executor adapters and build configuration committed,
 * and the real `node_modules` linked in, so isolation tests run without touching the real checkout.
 * Used by tests only.
 *
 * @example
 * const repo = createFixtureRepo();
 * createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
 */
export function createFixtureRepo(): FixtureRepo {
  const source = resolve(import.meta.dirname, '..', '..');
  const dir = mkdtempSync(join(tmpdir(), 'isolation-fixture-'));
  cpSync(join(source, 'checker'), join(dir, 'checker'), { recursive: true });
  for (const file of ['package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts']) cpSync(join(source, file), join(dir, file));
  for (const folder of ['demo', 'src/button', 'factory/executors']) cpSync(join(source, folder), join(dir, folder), { recursive: true });
  symlinkSync(join(source, 'node_modules'), join(dir, 'node_modules'));
  const run = (...args: string[]): string => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  run('init', '-q');
  run('config', 'user.email', 'test@example.invalid');
  run('config', 'user.name', 'test');
  run('config', 'commit.gpgsign', 'false');
  execFileSync('sh', ['-c', 'printf "node_modules\\n.factory/\\n" > .gitignore'], { cwd: dir });
  run('add', '-A');
  run('commit', '-q', '-m', 'fixture');
  return { dir, sha: run('rev-parse', 'HEAD') };
}
