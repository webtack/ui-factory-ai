// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createFixtureRepo } from '../isolation/fixture.ts';
import { checkSource } from './sources.ts';
import { buttonComponent } from './testButton.ts';

const repo = createFixtureRepo();
afterAll(() => rmSync(repo.dir, { recursive: true, force: true }));
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo.dir, encoding: 'utf8' }).trim();
const root = resolve(import.meta.dirname, '..', '..');

describe('checkSource', () => {
  it.each(buttonComponent().checks.map((c) => [c.id, c.file]))('returns the file of %s alone: %s', (id, file) => {
    const source = checkSource(repo.dir, sha, 'button', id);
    expect(source).toEqual({ path: file, content: readFileSync(join(root, file), 'utf8') });
    // One check only in the file.
    expect([...source!.content.matchAll(/^\s*id: '([a-z0-9-]+)',/gm)].map((m) => m[1])).toEqual([id]);
  });

  it('covers a component check, a shared one and build', () => {
    expect(checkSource(repo.dir, sha, 'button', 'focus-reachable')?.path).toBe('checker/components/button/checks/focus-reachable.mjs');
    expect(checkSource(repo.dir, sha, 'button', 'a11y-scan')?.path).toBe('checker/lib/checks/a11y-scan.mjs');
    expect(checkSource(repo.dir, sha, 'button', 'build')?.path).toBe('checker/lib/checks/build.mjs');
  });

  it('returns nothing for an unknown check, an unusable name or an unreadable commit', () => {
    expect(checkSource(repo.dir, sha, 'button', 'unknown')).toBeNull();
    expect(checkSource(repo.dir, sha, 'button', '../ids')).toBeNull();
    expect(checkSource(repo.dir, sha, '../lib', 'a11y-scan')).toBeNull();
    expect(checkSource(repo.dir, 'f'.repeat(40), 'button', 'focus-reachable')).toBeNull();
    expect(checkSource(repo.dir, null, 'button', 'build')).toBeNull();
  });
});
