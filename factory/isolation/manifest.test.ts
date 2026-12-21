// @vitest-environment node
import { chmodSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFixtureRepo, type FixtureRepo } from './fixture.ts';
import { assertApprovedDigest, createManifest, DigestMismatchError, verifyManifest } from './manifest.ts';
import { createSnapshot, removeSnapshot, type Snapshot } from './snapshot.ts';

let repo: FixtureRepo;
let snap: Snapshot;
const input = () => ({ snapshotDir: snap.snapshotDir, repoRoot: repo.dir });

beforeAll(() => {
  repo = createFixtureRepo();
  snap = createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
});
afterAll(() => {
  removeSnapshot(repo.dir, repo.sha);
  rmSync(repo.dir, { recursive: true, force: true });
});

describe('manifest', () => {
  it('covers snapshot files, root files and checker dependencies', () => {
    const paths = snap.manifest.entries.map((e) => e.path);
    expect(paths).toContain('snapshot/run.mjs');
    expect(paths).toContain('root/package.json');
    expect(paths).toContain('root/package-lock.json');
    expect(paths).toContain('deps/@axe-core/playwright/package.json');
    expect(paths).toContain('deps/playwright-core/package.json');
  });

  it('passes for an unchanged snapshot', () => {
    expect(verifyManifest(snap.manifest, input()).ok).toBe(true);
  });

  it('fails when a file is modified', () => {
    const file = join(snap.snapshotDir, 'run.mjs');
    chmodSync(file, 0o644);
    writeFileSync(file, '// tampered\n', { flag: 'a' });
    const result = verifyManifest(snap.manifest, input());
    expect(result.ok).toBe(false);
    expect(result.modified).toEqual(['snapshot/run.mjs']);
  });

  it('fails when a file is added or removed', () => {
    chmodSync(join(snap.snapshotDir), 0o755);
    writeFileSync(join(snap.snapshotDir, 'extra.mjs'), 'export {};\n');
    expect(verifyManifest(snap.manifest, input()).added).toEqual(['snapshot/extra.mjs']);
    rmSync(join(snap.snapshotDir, 'extra.mjs'));
    rmSync(join(snap.snapshotDir, 'playwright.config.mjs'));
    expect(verifyManifest(snap.manifest, input()).removed).toEqual(['snapshot/playwright.config.mjs']);
  });
});

describe('approved digest', () => {
  it('accepts the matching digest', () => {
    const { rootHash } = createManifest(input());
    expect(() => assertApprovedDigest(rootHash, rootHash)).not.toThrow();
  });

  it('refuses a mismatching digest', () => {
    expect(() => assertApprovedDigest('a'.repeat(64), 'b'.repeat(64))).toThrow(DigestMismatchError);
  });
});
