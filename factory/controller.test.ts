// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';
import type { CheckerReport, CheckerRunner } from './core/checker.ts';
import { FactoryController } from './controller.ts';
import { parseCard } from './core/card.ts';
import { ComponentError } from './core/registry.ts';
import { StubExecutor, type StubScript } from './executors/stub.ts';
import { createFixtureRepo, type FixtureRepo } from './isolation/fixture.ts';
import { createSnapshot, removeSnapshot, type Snapshot } from './isolation/snapshot.ts';

const card = { title: 'Save button', component: 'button', requirements: ['Is a native button', 'Works with Enter and Space'] };

let repo: FixtureRepo;
let snap: Snapshot;
let runsDir: string;

beforeEach(() => {
  repo = createFixtureRepo();
  snap = createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
  runsDir = mkdtempSync(join(tmpdir(), 'factory-runs-'));
});
afterEach(() => {
  removeSnapshot(repo.dir, repo.sha);
  rmSync(repo.dir, { recursive: true, force: true });
  rmSync(runsDir, { recursive: true, force: true });
});

/** A fake checker: exit codes come from a list, the report carries the workspace's real HEAD SHA. */
function fakeChecker(exitCodes: number[], opts: { wrongSha?: boolean; calls?: { n: number } } = {}): CheckerRunner {
  let call = 0;
  return async ({ workspaceDir, reportDir }) => {
    if (opts.calls) opts.calls.n++;
    const exitCode = exitCodes[Math.min(call++, exitCodes.length - 1)];
    const sha = opts.wrongSha ? 'f'.repeat(40) : execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workspaceDir, encoding: 'utf8' }).trim();
    const report: CheckerReport = {
      verdict: exitCode === 0 ? 'passed' : exitCode === 1 ? 'failed' : 'error',
      exitCode: exitCode as 0 | 1 | 2,
      commit: { sha, dirty: false },
      command: 'fake checker',
      checks: [{ id: 'focus-reachable', status: exitCode === 1 ? 'failed' : 'passed', reason: exitCode === 1 ? 'not reachable by Tab' : null }],
    };
    mkdirSync(reportDir, { recursive: true });
    writeFileSync(join(reportDir, 'report.json'), JSON.stringify(report));
    writeFileSync(join(reportDir, 'report.md'), '# fake\n');
    return { exitCode, command: 'fake checker', reportDir, report, stopped: false };
  };
}

function setup(checker: CheckerRunner, script?: StubScript, overrides: Record<string, unknown> = {}) {
  const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir, ...overrides });
  const controller = new FactoryController(config, { checker, executorFor: () => new StubExecutor(script) });
  return controller;
}

async function approved(controller: FactoryController, digest = snap.manifest.rootHash) {
  const run = await controller.createRun({ order: 'a save button', card, checkerDigest: digest });
  controller.submit(run.id);
  controller.approve(run.id, run.cardHash);
  return run.id;
}

describe('stub run', () => {
  it('passes through every state without a model call and ends awaiting a human', async () => {
    const controller = setup(fakeChecker([0]));
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('passed-awaiting-human');
    expect(run.history.map((h) => h.status)).toEqual(['draft', 'awaiting-approval', 'approved', 'executing', 'checking', 'passed-awaiting-human']);
    expect(run.attempts).toHaveLength(1);
    expect(run.attempts[0]).toMatchObject({ verdict: 'passed', invalid: false, checkerManifestHash: snap.manifest.rootHash });
    expect(run.baseSha).toBe(repo.sha);
    expect(controller.decide(id, 'accept').status).toBe('accepted');
  });

  it('writes the evidence layout and an ordered event log', async () => {
    const controller = setup(fakeChecker([0]));
    const id = await approved(controller);
    await controller.start(id);
    const dir = controller.store.dir(id);
    for (const f of ['run.json', 'card.json', 'approval.json', 'events.jsonl']) expect(existsSync(join(dir, f)), f).toBe(true);
    for (const f of ['sha.txt', 'diff.patch', 'executor.log', 'task.md', 'isolation-record.json', 'report/report.json', 'report/report.md']) {
      expect(existsSync(join(dir, 'attempts', '1', f)), f).toBe(true);
    }
    const sha = readFileSync(join(dir, 'attempts', '1', 'sha.txt'), 'utf8').trim();
    expect(sha).toBe(controller.store.read(id).attempts[0].sha);
    const events = controller.store.events(id);
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(['run-created', 'run-started', 'executor-started', 'executor-finished', 'status']));
    // The run branch holds the committed attempt.
    const branchSha = execFileSync('git', ['rev-parse', `factory/${id}`], { cwd: repo.dir, encoding: 'utf8' }).trim();
    expect(branchSha).toBe(sha);
  });
});

describe('automatic checker digest', () => {
  it('computes the digest from the snapshot of HEAD and records its source in both records', async () => {
    const controller = setup(fakeChecker([0]));
    const created = await controller.createRun({ order: 'a save button', card });
    expect(created.checkerDigest).toBe(snap.manifest.rootHash);
    expect(created.checkerDigestSource).toBe('auto');
    controller.submit(created.id);
    controller.approve(created.id, created.cardHash);
    const run = await controller.start(created.id);
    expect(run.status).toBe('passed-awaiting-human');
    expect(run.checkerDigestSource).toBe('auto');
    const record = JSON.parse(readFileSync(join(controller.store.dir(created.id), 'attempts', '1', 'isolation-record.json'), 'utf8'));
    expect(record).toMatchObject({ approvedDigest: snap.manifest.rootHash, approvedDigestSource: 'auto' });
  });

  it('creates the snapshot when none exists yet', async () => {
    removeSnapshot(repo.dir, repo.sha);
    const controller = setup(fakeChecker([0]));
    const created = await controller.createRun({ order: 'x', card });
    expect(created.checkerDigest).toBe(snap.manifest.rootHash);
    expect(existsSync(join(repo.dir, '.factory', 'snapshots', repo.sha, 'manifest.json'))).toBe(true);
  });

  it('refuses to compute a digest on a dirty tree', async () => {
    const controller = setup(fakeChecker([0]));
    writeFileSync(join(repo.dir, 'uncommitted.txt'), 'x');
    await expect(controller.createRun({ order: 'x', card })).rejects.toThrow(/uncommitted/);
  });

  it('records a supplied digest as supplied and still refuses a mismatch', async () => {
    const controller = setup(fakeChecker([0]));
    const id = await approved(controller, 'deadbeef');
    expect(controller.store.read(id).checkerDigestSource).toBe('supplied');
    await expect(controller.start(id)).rejects.toThrow(/digest mismatch/i);
  });

  it('ends as isolation-violation when a snapshot file changes during the executor phase', async () => {
    let checkerCalls = 0;
    const checker: CheckerRunner = async (input) => { checkerCalls++; return fakeChecker([0])(input); };
    const controller = setup(checker, () => {
      const file = join(snap.snapshotDir, 'lib', 'checks.mjs');
      chmodSync(file, 0o644);
      writeFileSync(file, 'export const checks = [];\n');
    });
    const created = await controller.createRun({ order: 'x', card });
    controller.submit(created.id);
    controller.approve(created.id, created.cardHash);
    const run = await controller.start(created.id);
    expect(run.status).toBe('isolation-violation');
    expect(checkerCalls).toBe(0);
    const record = JSON.parse(readFileSync(join(controller.store.dir(created.id), 'attempts', '1', 'isolation-record.json'), 'utf8'));
    expect(record).toMatchObject({ result: 'isolation-violation', approvedDigestSource: 'auto' });
  });
});

describe('attempt limit and feedback', () => {
  it('hands off after the initial attempt and two failed fixes', async () => {
    const calls = { n: 0 };
    const seen: (string | null)[] = [];
    const controller = setup(fakeChecker([1], { calls }), (input) => {
      seen.push(input.feedback);
      writeFileSync(join(input.workspaceDir, `change-${input.attempt}.txt`), 'x');
    });
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('handed-to-human');
    expect(calls.n).toBe(3);
    expect(run.attempts.map((a) => a.verdict)).toEqual(['failed', 'failed', 'failed']);
    expect(new Set(run.attempts.map((a) => a.sha)).size).toBe(3);
    expect(new Set(run.attempts.map((a) => a.checkerManifestHash)).size).toBe(1);
    expect(controller.store.events(id).some((e) => e.type === 'attempt-limit-reached')).toBe(true);
    // Attempt 1 has no feedback; later attempts get failing ids and reasons, no checker files.
    expect(seen[0]).toBeNull();
    expect(seen[1]).toContain('focus-reachable: not reachable by Tab');
    expect(seen[1]).not.toMatch(/run\.mjs|checker\//);
  });

  it('accepts a second attempt that passes after a rejection', async () => {
    const controller = setup(fakeChecker([1, 0]));
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('passed-awaiting-human');
    expect(run.attempts.map((a) => a.verdict)).toEqual(['failed', 'passed']);
    expect(run.attempts[0].sha).not.toBe(run.attempts[1].sha);
  });
});

describe('refusals', () => {
  it('does not start on a wrong checker digest', async () => {
    let executed = false;
    const controller = setup(fakeChecker([0]), () => void (executed = true));
    const id = await approved(controller, 'deadbeef');
    await expect(controller.start(id)).rejects.toThrow(/digest mismatch/i);
    expect(executed).toBe(false);
    expect(controller.store.read(id).status).toBe('approved');
  });

  it('refuses a dirty working tree', async () => {
    let executed = false;
    const controller = setup(fakeChecker([0]), () => void (executed = true));
    const id = await approved(controller);
    writeFileSync(join(repo.dir, 'uncommitted.txt'), 'x');
    await expect(controller.start(id)).rejects.toThrow(/uncommitted/);
    expect(executed).toBe(false);
    expect(controller.store.read(id).status).toBe('approved');
  });

  it('refuses to start a run that is not approved', async () => {
    const controller = setup(fakeChecker([0]));
    const run = await controller.createRun({ order: 'x', card, checkerDigest: snap.manifest.rootHash });
    await expect(controller.start(run.id)).rejects.toThrow(/not "approved"/);
  });
});

describe('checker outcomes', () => {
  it('maps exit code 2 to environment-error without consuming an attempt', async () => {
    const controller = setup(fakeChecker([2]));
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('environment-error');
    expect(run.attempts).toHaveLength(1);
    expect(run.attempts[0].verdict).toBe('error');
    expect(run.history.map((h) => h.status)).not.toContain('rejected');
  });

  it('marks an attempt invalid when the report SHA differs from the attempt SHA', async () => {
    const controller = setup(fakeChecker([0], { wrongSha: true }));
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('handed-to-human');
    expect(run.attempts.every((a) => a.invalid && a.verdict === 'invalid')).toBe(true);
    expect(run.history.map((h) => h.status)).not.toContain('passed-awaiting-human');
  });
});

describe('executor failures and budget', () => {
  it('ends as environment-error when the executor cannot start, without a checker run or a counted attempt', async () => {
    const calls = { n: 0 };
    // The stub cannot report a spawn error itself, so use a custom executor.
    const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir });
    const c = new FactoryController(config, {
      checker: fakeChecker([0], { calls }),
      executorFor: () => ({ name: 'broken', run: async () => ({ exitCode: null, spawnError: 'spawn claude ENOENT' }) }),
    });
    const id = await approved(c);
    const run = await c.start(id);
    expect(run.status).toBe('environment-error');
    expect(calls.n).toBe(0);
    expect(run.history.map((h) => h.status)).not.toContain('rejected');
  });

  it('still commits and checks when the executor exits non-zero', async () => {
    const calls = { n: 0 };
    const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir });
    const c = new FactoryController(config, {
      checker: fakeChecker([0], { calls }),
      executorFor: () => ({ name: 'failing', run: async () => ({ exitCode: 7, spawnError: null }) }),
    });
    const run = await c.start(await approved(c));
    expect(calls.n).toBe(1);
    expect(run.attempts[0]).toMatchObject({ executorExitCode: 7, verdict: 'passed' });
  });

  it('gives each attempt an equal share of the run budget', () => {
    const controller = setup(fakeChecker([0]));
    expect(controller.attemptBudget()).toBe(2); // 6 USD over 1 + 2 attempts
    expect(controller.attemptBudget() * 3).toBeLessThanOrEqual(6);
  });
});

describe('stop', () => {
  it('ends a long-running executor process and never runs the checker', async () => {
    const calls = { n: 0 };
    const controller = setup(fakeChecker([0], { calls }), async (input) => {
      await input.processes.run({
        command: 'sleep', args: ['30'], cwd: input.workspaceDir,
        env: { PATH: process.env.PATH ?? '' }, logFile: input.logFile,
      });
    });
    const id = await approved(controller);
    const started = Date.now();
    const running = controller.start(id);
    await new Promise((r) => setTimeout(r, 800));
    expect(controller.activeRunId).toBe(id);
    controller.stop(id);
    const run = await running;
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(run.status).toBe('stopped');
    expect(calls.n).toBe(0);
    expect(controller.store.events(id).some((e) => e.type === 'stop-requested')).toBe(true);
  });

  it('stops a run that has not started', async () => {
    const controller = setup(fakeChecker([0]));
    const id = await approved(controller);
    expect(controller.stop(id).status).toBe('stopped');
  });
});

describe('component registry', () => {
  it('rejects an unsupported component at creation and creates no run', async () => {
    const controller = setup(fakeChecker([0]));
    const error = await controller.createRun({ order: 'x', card: { ...card, component: 'modal' }, checkerDigest: snap.manifest.rootHash }).catch((e) => e);
    expect(error).toBeInstanceOf(ComponentError);
    expect(error.message).toBe('Unsupported component "modal". Supported components: button.');
    expect(controller.store.list()).toHaveLength(0);
  });

  it('accepts button, defaults a missing component and reads the legacy value as button', async () => {
    const controller = setup(fakeChecker([0]));
    const given = await controller.createRun({ order: 'x', card, checkerDigest: 'd' });
    expect(given.card.component).toBe('button');
    const { component: _omitted, ...withoutComponent } = card;
    expect((await controller.createRun({ order: 'x', card: parseCard(withoutComponent), checkerDigest: 'd' })).card.component).toBe('button');
    expect((await controller.createRun({ order: 'x', card: parseCard({ ...card, component: 'Save button' }), checkerDigest: 'd' })).card.component).toBe('button');
  });

  it('refuses a requested component that differs from the card', async () => {
    const controller = setup(fakeChecker([0]));
    await expect(controller.createRun({ order: 'x', card, component: 'modal', checkerDigest: 'd' })).rejects.toThrow('Component "modal" differs from the card\'s component "button".');
    expect(controller.store.list()).toHaveLength(0);
  });

  it('rejects an edit to an unsupported component and leaves the run unchanged', async () => {
    const controller = setup(fakeChecker([0]));
    const id = await approved(controller);
    const before = controller.store.read(id);
    expect(() => controller.edit(id, { ...card, component: 'modal' })).toThrow(/Unsupported component "modal"/);
    expect(controller.store.read(id)).toEqual(before);
  });

  it('refuses to start when the pinned snapshot does not support the component, and starts no executor', async () => {
    let executors = 0;
    const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir });
    const controller = new FactoryController(config, { checker: fakeChecker([0]), executorFor: () => (executors++, new StubExecutor()) });
    const id = await approved(controller);
    const run = controller.store.read(id);
    run.card = { ...run.card, component: 'modal' };
    controller.store.save(run);
    await expect(controller.start(id)).rejects.toThrow(/Unsupported component "modal"/);
    expect(executors).toBe(0);
    expect(controller.store.read(id).status).toBe('approved');
    expect(controller.store.events(id).find((e) => e.type === 'start-refused')?.data.reason).toMatch(/Unsupported component "modal"/);
  });

  it('passes the approved card component to the checker', async () => {
    const seen: string[] = [];
    const inner = fakeChecker([0]);
    const controller = setup(async (input) => (seen.push(input.component), inner(input)));
    await controller.start(await approved(controller));
    expect(seen).toEqual(['button']);
  });

  it('lists the supported components on a dirty working tree', () => {
    const controller = setup(fakeChecker([0]));
    writeFileSync(join(repo.dir, 'untracked.txt'), 'x');
    writeFileSync(join(repo.dir, 'checker', 'components', 'button', 'component.json'), '{}');
    expect(controller.listComponents()[0].label).toBe('Button');
    expect(controller.listComponents().map((c) => c.id)).toEqual(['button']);
  });
});

describe('component params', () => {
  const params = { text: 'Pay', background: 'navy', color: 'white', size: 'xl' };

  it('rejects a card with params outside the declaration at creation and creates no run', async () => {
    const controller = setup(fakeChecker([0]));
    const error = await controller.createRun({ order: 'x', card: { ...card, params: { background: 'hotpink' } }, checkerDigest: 'd' }).catch((e) => e);
    expect(error).toBeInstanceOf(ComponentError);
    expect(error.message).toContain('background: "hotpink" is not allowed; use one of: white, navy, red, yellow');
    expect(controller.store.list()).toHaveLength(0);
  });

  it('rejects an invalid edit and leaves the run unchanged; a changed colour voids the approval', async () => {
    const controller = setup(fakeChecker([0]));
    const run = await controller.createRun({ order: 'x', card: { ...card, params }, checkerDigest: snap.manifest.rootHash });
    controller.submit(run.id);
    controller.approve(run.id, run.cardHash);
    const before = controller.store.read(run.id);
    expect(() => controller.edit(run.id, { ...before.card, params: { ...params, size: 'huge' } })).toThrow(/size: "huge"/);
    expect(controller.store.read(run.id)).toEqual(before);
    expect(controller.edit(run.id, { ...before.card, params: { ...params, background: 'red' } }).status).toBe('awaiting-approval');
  });

  it('passes exactly the approved params to the checker and states them in the task', async () => {
    const seen: (Record<string, string> | undefined)[] = [];
    const inner = fakeChecker([0]);
    const controller = setup(async (input) => (seen.push(input.params), inner(input)));
    const run = await controller.createRun({ order: 'x', card: { ...card, params }, checkerDigest: snap.manifest.rootHash });
    controller.submit(run.id);
    controller.approve(run.id, run.cardHash);
    await controller.start(run.id);
    expect(seen).toEqual([params]);
    expect(readFileSync(join(controller.store.dir(run.id), 'attempts', '1', 'task.md'), 'utf8')).toContain('- Size: xl (font size 24px)');
    expect(controller.store.events(run.id).find((e) => e.type === 'run-started')?.data.params).toEqual(params);
  });

  it('passes no params for a card without them and states the defaults in the task', async () => {
    const seen: unknown[] = [];
    const inner = fakeChecker([0]);
    const controller = setup(async (input) => (seen.push(input.params), inner(input)));
    const id = await approved(controller);
    await controller.start(id);
    expect(seen).toEqual([undefined]);
    expect(readFileSync(join(controller.store.dir(id), 'attempts', '1', 'task.md'), 'utf8')).toContain('- Text: "Зберегти"');
  });

  it('hands the resolved params to the executor and a default stub run applies them', async () => {
    const seen: Record<string, string>[] = [];
    const controller = new FactoryController(loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir }), {
      checker: fakeChecker([0]),
      executorFor: () => { const stub = new StubExecutor(); const run = stub.run.bind(stub); stub.run = (input) => (seen.push(input.params), run(input)); return stub; },
    });
    const ordered = { text: 'Pay', background: 'red', color: 'yellow', size: 'small' };
    const run = await controller.createRun({ order: 'x', card: { ...card, params: ordered }, checkerDigest: snap.manifest.rootHash });
    controller.submit(run.id);
    controller.approve(run.id, run.cardHash);
    await controller.start(run.id);
    expect(seen).toEqual([{ text: 'Pay', background: '#b00020', color: '#ffd60a', size: 'small' }]);
    const sha = controller.store.read(run.id).attempts[0].sha;
    const committed = execFileSync('git', ['show', `${sha}:demo/params.ts`], { cwd: repo.dir, encoding: 'utf8' });
    expect(committed).toContain("{ text: 'Pay', background: '#b00020', color: '#ffd60a', size: 'small' }");
  });

  it('refuses to start when the params are not valid for the pinned snapshot, and starts no executor', async () => {
    let executors = 0;
    const controller = new FactoryController(loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir }), { checker: fakeChecker([0]), executorFor: () => (executors++, new StubExecutor()) });
    const id = await approved(controller);
    const run = controller.store.read(id);
    run.card = { ...run.card, params: { color: 'pink' } };
    controller.store.save(run);
    await expect(controller.start(id)).rejects.toThrow(/color: "pink"/);
    expect(executors).toBe(0);
    expect(controller.store.read(id).status).toBe('approved');
  });
});

