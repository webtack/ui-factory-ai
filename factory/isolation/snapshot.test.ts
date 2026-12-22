// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { accessSync, constants, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFixtureRepo, type FixtureRepo } from './fixture.ts';
import { createSnapshot, createWorkspace, removeSnapshot, type Snapshot } from './snapshot.ts';

let repo: FixtureRepo;
let snap: Snapshot;
const workspace = () => join(repo.dir, '..', `ws-${repo.sha.slice(0, 8)}`);

beforeAll(() => {
  repo = createFixtureRepo();
  snap = createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
});
afterAll(() => {
  removeSnapshot(repo.dir, repo.sha);
  rmSync(repo.dir, { recursive: true, force: true });
});

describe('snapshot', () => {
  it('equals git ls-tree of checker/ at the pinned SHA', () => {
    const tree = execFileSync('git', ['ls-tree', '-r', '--name-only', repo.sha, 'checker'], { cwd: repo.dir, encoding: 'utf8' })
      .split('\n').filter(Boolean).map((p) => p.replace(/^checker\//, '')).sort();
    const files = snap.manifest.entries.filter((e) => e.path.startsWith('snapshot/')).map((e) => e.path.slice('snapshot/'.length));
    expect(files).toEqual(tree);
  });

  it('is not writable', () => {
    expect(() => accessSync(join(snap.snapshotDir, 'run.mjs'), constants.W_OK)).toThrow();
    expect(() => writeFileSync(join(snap.snapshotDir, 'new.txt'), 'x')).toThrow();
  });

  it('runs `node run.mjs --help` with the root node_modules', () => {
    const out = execFileSync('node', [join(snap.snapshotDir, 'run.mjs'), '--help'], { encoding: 'utf8' });
    expect(out).toContain('Usage');
    const resolved = execFileSync(
      'node',
      ['-e', "console.log(require.resolve('@axe-core/playwright'))"],
      { cwd: snap.snapshotDir, encoding: 'utf8' },
    );
    expect(resolved).toContain('node_modules');
  });

  it('refuses to overwrite an existing snapshot', () => {
    expect(() => createSnapshot({ repoRoot: repo.dir, sha: repo.sha })).toThrow(/already exists/);
  });
});

describe('workspace', () => {
  it('holds exactly the listed paths and no repository', () => {
    const dir = createWorkspace({ repoRoot: repo.dir, sha: repo.sha, workspaceDir: workspace(), paths: ['package.json', 'demo', 'src/button'] });
    try {
      expect(readdirSync(dir).sort()).toEqual(['demo', 'package.json', 'src']);
      expect(readdirSync(join(dir, 'src'))).toEqual(['button']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
