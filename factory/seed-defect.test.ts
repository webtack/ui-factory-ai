// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApi, listen } from './api.ts';
import { loadConfig } from './config.ts';
import { FactoryController } from './controller.ts';
import type { CheckerRunner } from './core/checker.ts';
import { createFixtureRepo, type FixtureRepo } from './isolation/fixture.ts';
import { createSnapshot, removeSnapshot } from './isolation/snapshot.ts';

const BUTTON = 'src/button/Button.tsx';
let repo: FixtureRepo;
let digest: string;
let runsDir: string;
let defectSha: string;

/** Rejects the workspace for `focus-reachable` when it holds the defective button. */
const checker: CheckerRunner = async ({ workspaceDir, reportDir }) => {
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workspaceDir, encoding: 'utf8' }).trim();
  const defective = readFileSync(join(workspaceDir, BUTTON), 'utf8').includes('DEFECT');
  const exitCode = defective ? (1 as const) : (0 as const);
  const report = {
    verdict: defective ? ('failed' as const) : ('passed' as const), exitCode, commit: { sha, dirty: false }, command: 'fake',
    checks: [{ id: 'focus-reachable', status: defective ? 'failed' : 'passed', reason: defective ? 'not reachable by Tab' : null }],
  };
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(join(reportDir, 'report.json'), JSON.stringify(report));
  return { exitCode, command: 'fake', reportDir, report, stopped: false };
};

beforeEach(() => {
  repo = createFixtureRepo();
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: repo.dir, encoding: 'utf8' }).trim();
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  git('checkout', '-q', '-b', 'demo/defect');
  writeFileSync(join(repo.dir, BUTTON), `${readFileSync(join(repo.dir, BUTTON), 'utf8')}// DEFECT\n`);
  git('commit', '-q', '-am', 'defect');
  defectSha = git('rev-parse', 'HEAD');
  git('checkout', '-q', branch);
  digest = createSnapshot({ repoRoot: repo.dir, sha: repo.sha }).manifest.rootHash;
  runsDir = mkdtempSync(join(tmpdir(), 'factory-seed-'));
});
afterEach(() => {
  removeSnapshot(repo.dir, repo.sha);
  rmSync(repo.dir, { recursive: true, force: true });
  rmSync(runsDir, { recursive: true, force: true });
});

async function execute(seedDefect: boolean) {
  const controller = new FactoryController(loadConfig({ seedDefect, repoRoot: repo.dir, runsDir }), { checker });
  const created = await controller.createRun({ checkerDigest: digest });
  controller.submit(created.id);
  controller.approve(created.id, created.cardHash);
  return { controller, run: await controller.start(created.id) };
}

describe('seeded defect mode', () => {
  it('rejects all three attempts, hands the run to a human and records the seeded version', async () => {
    const { controller, run } = await execute(true);
    expect(run.status).toBe('handed-to-human');
    expect(run.attempts.map((a) => a.verdict)).toEqual(['failed', 'failed', 'failed']);
    expect(run.seededDefect).toEqual({ ref: 'demo/defect', sha: defectSha });
    expect(controller.executorSetup.seededDefect).toEqual(run.seededDefect);
    // The record keeps the mode on a server started without the flag.
    const plain = new FactoryController(loadConfig({ repoRoot: repo.dir, runsDir }));
    expect(plain.store.read(run.id).seededDefect).toEqual(run.seededDefect);
    expect(plain.executorSetup).toEqual({ name: 'stub', followsInstructions: false });
  });

  it('is reported by GET /executor and marked in GET /runs', async () => {
    const { controller, run } = await execute(true);
    const config = loadConfig({ seedDefect: true, repoRoot: repo.dir, runsDir, port: 0 });
    const server = createApi(controller, config);
    const base = `http://127.0.0.1:${await listen(server, config)}`;
    try {
      const get = async (path: string) => (await fetch(base + path)).json();
      expect((await get('/executor')).seededDefect).toEqual({ ref: 'demo/defect', sha: defectSha });
      expect((await get('/runs')).runs).toEqual([expect.objectContaining({ id: run.id, seededDefect: true })]);
    } finally {
      await new Promise((r) => server.close(r));
    }
  });

  it('injects nothing and records nothing without the mode', async () => {
    const { run } = await execute(false);
    expect(run.status).toBe('passed-awaiting-human');
    expect(run.seededDefect).toBeUndefined();
  });
});
