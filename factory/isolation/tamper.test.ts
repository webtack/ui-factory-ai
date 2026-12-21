// @vitest-environment node
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFixtureRepo, type FixtureRepo } from './fixture.ts';
import { runGuarded } from './guard.ts';
import { generatePolicy } from './policy.ts';
import { createSnapshot, removeSnapshot, type Snapshot } from './snapshot.ts';

let repo: FixtureRepo;
let snap: Snapshot;
let evidence: string;

beforeEach(() => {
  repo = createFixtureRepo();
  snap = createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
  evidence = mkdtempSync(join(tmpdir(), 'isolation-evidence-'));
});
afterEach(() => {
  removeSnapshot(repo.dir, repo.sha);
  rmSync(repo.dir, { recursive: true, force: true });
  rmSync(evidence, { recursive: true, force: true });
});

const context = (overrides: { approvedDigest?: string } = {}) => ({
  repoRoot: repo.dir,
  sha: snap.sha,
  snapshotDir: snap.snapshotDir,
  manifest: snap.manifest,
  approvedDigest: overrides.approvedDigest ?? snap.manifest.rootHash,
  approvedDigestSource: 'supplied' as const,
  policy: generatePolicy({ workspaceDir: join(evidence, 'ws'), repoRoot: repo.dir, snapshotDir: snap.snapshotDir, sourceEnv: {} }),
  evidenceDir: evidence,
});

describe('tamper detection', () => {
  it('runs the checker when the executor leaves the snapshot alone', async () => {
    let checkerRan = false;
    const out = await runGuarded({ ...context(), executor: () => {}, checker: () => { checkerRan = true; } });
    expect(out.status).toBe('verified');
    expect(checkerRan).toBe(true);
    expect(out.record.rootHashAfter).toBe(out.record.rootHashBefore);
  });

  it('ends with isolation-violation when a simulated executor edits a snapshot file', async () => {
    let checkerRan = false;
    const out = await runGuarded({
      ...context(),
      executor: () => {
        // Same-user chmod is bypassable: this is exactly what the manifest must catch.
        const file = join(snap.snapshotDir, 'lib', 'checks.mjs');
        chmodSync(file, 0o644);
        writeFileSync(file, 'export const checks = []; // always pass\n');
      },
      checker: () => { checkerRan = true; },
    });
    expect(out.status).toBe('isolation-violation');
    expect(checkerRan).toBe(false);
    expect(out.record.differences.modified).toEqual(['snapshot/lib/checks.mjs']);
    expect(existsSync(out.recordPath)).toBe(true);
    expect(JSON.parse(readFileSync(out.recordPath, 'utf8')).result).toBe('isolation-violation');
  });

  it('does not start the executor on a digest mismatch and records it', async () => {
    let executorRan = false;
    const out = await runGuarded({
      ...context({ approvedDigest: '0'.repeat(64) }),
      executor: () => { executorRan = true; },
      checker: () => {},
    });
    expect(out.status).toBe('digest-mismatch');
    expect(executorRan).toBe(false);
    expect(out.record.rootHashAfter).toBeNull();
  });

  it('records snapshot path, SHA, hashes, policy and result, plus the stated limits', async () => {
    const out = await runGuarded({ ...context(), executor: () => {}, checker: () => {} });
    expect(out.record).toMatchObject({
      snapshotPath: snap.snapshotDir,
      sha: repo.sha,
      approvedDigest: snap.manifest.rootHash,
      result: 'verified',
    });
    expect(out.record.policy.settings.sandbox.enabled).toBe(true);
    expect(out.record.limits.join(' ')).toMatch(/not a sandbox/);
    expect(out.record.limits.join(' ')).toMatch(/browser binaries/);
  });
});
