// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config.ts';
import { type CheckerReport, type CheckerRunner, type CheckProgress, parseProgress } from './core/checker.ts';
import { FactoryController } from './controller.ts';
import { hashCard, parseCard } from './core/card.ts';
import { ComponentError } from './core/registry.ts';
import { readEdit } from './core/edits.ts';
import { StubExecutor, type StubScript } from './executors/stub.ts';
import { createFixtureRepo, type FixtureRepo } from './isolation/fixture.ts';
import { createSnapshot, removeSnapshot, type Snapshot } from './isolation/snapshot.ts';

const card = { component: 'button' };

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

/** A controller with a scripted executor that counts as able to follow an instruction. */
function setup(checker: CheckerRunner, script?: StubScript, overrides: Record<string, unknown> = {}) {
  const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir, ...overrides });
  const controller = new FactoryController(config, {
    checker,
    executorFor: () => new StubExecutor(script),
    executorSetup: { name: 'stub', followsInstructions: true },
  });
  return controller;
}

async function approved(controller: FactoryController, digest = snap.manifest.rootHash) {
  const run = await controller.createRun({ checkerDigest: digest });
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
  });
});

describe('automatic checker digest', () => {
  it('computes the digest from the snapshot of HEAD and records its source in both records', async () => {
    const controller = setup(fakeChecker([0]));
    const created = await controller.createRun({});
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
    const created = await controller.createRun({});
    expect(created.checkerDigest).toBe(snap.manifest.rootHash);
    expect(existsSync(join(repo.dir, '.factory', 'snapshots', repo.sha, 'manifest.json'))).toBe(true);
  });

  it('refuses to compute a digest on a dirty tree', async () => {
    const controller = setup(fakeChecker([0]));
    writeFileSync(join(repo.dir, 'uncommitted.txt'), 'x');
    await expect(controller.createRun({})).rejects.toThrow(/uncommitted/);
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
    const created = await controller.createRun({});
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
      writeFileSync(join(input.workspaceDir, `src/button/change-${input.attempt}.txt`), 'x');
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

  it('starts when the only uncommitted changes are under evidence/', async () => {
    const controller = setup(fakeChecker([0]));
    mkdirSync(join(repo.dir, 'evidence'), { recursive: true });
    writeFileSync(join(repo.dir, 'evidence', 'run.json'), '{}');
    const id = await approved(controller);
    await expect(controller.start(id)).resolves.toMatchObject({ status: 'passed-awaiting-human' });
  });

  it('refuses to start a run that is not approved', async () => {
    const controller = setup(fakeChecker([0]));
    const run = await controller.createRun({ checkerDigest: snap.manifest.rootHash });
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
      executorFor: () => ({ name: 'broken', run: async () => ({ exitCode: null, spawnError: 'spawn claude ENOENT', usage: { status: 'unknown' } }) }),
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
      executorFor: () => ({ name: 'failing', run: async () => ({ exitCode: 7, spawnError: null, usage: { status: 'unknown' } }) }),
    });
    const run = await c.start(await approved(c));
    expect(calls.n).toBe(1);
    expect(run.attempts[0]).toMatchObject({ executorExitCode: 7, verdict: 'passed' });
  });

  it('gives each attempt an equal share of the run budget', () => {
    const controller = setup(fakeChecker([0]), undefined, { executor: 'claude' });
    expect(controller.attemptBudget()).toBe(2); // 6 USD over 1 + 2 attempts
    expect(controller.attemptBudget() * 3).toBeLessThanOrEqual(6);
  });
});

describe('check progress', () => {
  /** A checker that streams `progress` and then writes a report with `checks`. */
  const streaming = (progress: CheckProgress[], checks: CheckerReport['checks'], during?: (controller: string[]) => void, events?: () => string[]): CheckerRunner => async (input) => {
    for (const p of progress) input.onProgress?.(p);
    during?.(events?.() ?? []);
    const run = await fakeChecker([0])(input);
    return { ...run, report: { ...run.report!, checks } };
  };
  const checkEvents = (controller: FactoryController, id: string) =>
    controller.store.events(id).filter((e) => e.type.startsWith('check-')).map((e) => [e.type, e.data.check, e.data.status].filter(Boolean).join(' '));

  it('logs progress while the checker runs and corrects what the report says differently', async () => {
    let live: string[] = [];
    let id = '';
    let controller: FactoryController;
    controller = setup(streaming(
      [
        { id: 'build', status: 'running', reason: null },
        { id: 'build', status: 'passed', reason: null },
        { id: 'focus-reachable', status: 'running', reason: null },
      ],
      [{ id: 'build', status: 'not-run', reason: 'Checker error' }, { id: 'focus-reachable', status: 'passed', reason: null }],
      (seen) => { live = seen; },
      () => checkEvents(controller, id),
    ));
    id = await approved(controller);
    await controller.start(id);
    expect(live).toEqual(['check-started build', 'check-result build passed', 'check-started focus-reachable']);
    expect(checkEvents(controller, id).slice(live.length)).toEqual(['check-result build not-run', 'check-result focus-reachable passed']);
  });

  it('reads only well-formed progress lines', () => {
    expect(parseProgress('@@check {"id":"build","status":"running","reason":null}')).toEqual({ id: 'build', status: 'running', reason: null });
    for (const line of ['PASSED (exit 0)', '@@check {', '@@check {"id":"build","status":"great"}']) expect(parseProgress(line)).toBeNull();
  });

  it('does not repeat a result that the report confirms', async () => {
    const result = { id: 'build', status: 'passed' as const, reason: null };
    const controller = setup(streaming([{ ...result, status: 'running' }, result], [result]));
    const id = await approved(controller);
    await controller.start(id);
    expect(checkEvents(controller, id)).toEqual(['check-started build', 'check-result build passed']);
  });

  it('logs no result for the check that a stop interrupts', async () => {
    const controller = setup(async (input) => {
      input.onProgress?.({ id: 'build', status: 'running', reason: null });
      controller.stop(controller.activeRunId!);
      input.onProgress?.({ id: 'build', status: 'failed', reason: 'browser closed' });
      return { exitCode: null, command: 'fake', reportDir: input.reportDir, report: null, stopped: true };
    });
    const id = await approved(controller);
    expect((await controller.start(id)).status).toBe('stopped');
    expect(checkEvents(controller, id)).toEqual(['check-started build']);
  });
});

describe('requested edits', () => {
  it('stores the content apart from the event log, which only names the record', async () => {
    const controller = setup(fakeChecker([0]), (input) => {
      input.onActivity?.({ action: 'read', path: 'src/button/button.css' });
      input.onActivity?.({ action: 'edit', path: 'src/button/button.css', requested: { old: 'SECRET-OLD', new: 'SECRET-NEW', remark: 'SECRET-REMARK' } });
      input.onActivity?.({ action: 'edit', path: null });
    });
    const id = await approved(controller);
    await controller.start(id);
    const activity = controller.store.events(id).filter((e) => e.type === 'executor-activity').map((e) => e.data.edit);
    expect(activity).toEqual([undefined, 1, undefined]);
    expect(JSON.stringify(controller.store.events(id))).not.toContain('SECRET');
    expect(readEdit(join(controller.store.dir(id), 'attempts', '1'), 1)).toMatchObject({ path: 'src/button/button.css', old: 'SECRET-OLD', new: 'SECRET-NEW', remark: 'SECRET-REMARK', remarkCut: false });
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

describe('time limit', () => {
  /** A process that never finishes by itself; its pid is written to `pidFile`. */
  const hang = (processes: import('./core/process.ts').ProcessTracker, cwd: string, logFile: string, pidFile: string) =>
    processes.run({ command: 'sh', args: ['-c', `echo $$ > '${pidFile}'; exec sleep 30`], cwd, env: { PATH: process.env.PATH ?? '' }, logFile });
  const alive = (pidFile: string): boolean => {
    try {
      process.kill(Number(readFileSync(pidFile, 'utf8')), 0);
      return true;
    } catch {
      return false;
    }
  };

  it('records the default of 600 seconds with the run limits', async () => {
    const run = await setup(fakeChecker([0])).createRun({ checkerDigest: 'd' });
    expect(run.limits.timeLimitSeconds).toBe(600);
  });

  it('records the limit that applies when the run starts', async () => {
    const id = await approved(setup(fakeChecker([0])));
    const run = await setup(fakeChecker([0]), undefined, { timeLimitSeconds: 120 }).start(id);
    expect(run.limits.timeLimitSeconds).toBe(120);
  });

  it('ends a hanging executor, runs no check and hands the run to a human', async () => {
    const calls = { n: 0 };
    const pidFile = join(runsDir, 'executor.pid');
    const controller = setup(fakeChecker([0], { calls }), async (input) => {
      await hang(input.processes, input.workspaceDir, input.logFile, pidFile);
    }, { timeLimitSeconds: 1 });
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('handed-to-human');
    expect(run.note).toContain('time limit of 1 seconds');
    expect(run.attempts.map((a) => a.verdict)).toEqual(['stopped']);
    expect(calls.n).toBe(0);
    expect(alive(pidFile)).toBe(false);
    const types = controller.store.events(id).map((e) => e.type);
    expect(types).toContain('time-limit-reached');
    expect(types).not.toContain('stop-requested');
  });

  it('ends a hanging checker, logs no further result and starts no other attempt', async () => {
    const pidFile = join(runsDir, 'checker.pid');
    const controller = setup(async (input) => {
      input.onProgress?.({ id: 'build', status: 'running', reason: null });
      await hang(input.processes, input.workspaceDir, input.logFile, pidFile);
      input.onProgress?.({ id: 'build', status: 'failed', reason: 'ended' });
      return { exitCode: null, command: 'fake', reportDir: input.reportDir, report: null, stopped: true };
    }, undefined, { timeLimitSeconds: 1 });
    const id = await approved(controller);
    const run = await controller.start(id);
    expect(run.status).toBe('handed-to-human');
    expect(run.note).toContain('time limit');
    expect(run.attempts.map((a) => a.verdict)).toEqual(['stopped']);
    expect(alive(pidFile)).toBe(false);
    expect(controller.store.events(id).some((e) => e.type === 'check-result')).toBe(false);
  });

  it('keeps a run stopped when a human stopped it before the limit', async () => {
    const controller = setup(fakeChecker([0]), async (input) => {
      await hang(input.processes, input.workspaceDir, input.logFile, join(runsDir, 'stopped.pid'));
    }, { timeLimitSeconds: 1 });
    const id = await approved(controller);
    const running = controller.start(id);
    await new Promise((r) => setTimeout(r, 300));
    controller.stop(id);
    // The process ends long before the limit; wait past it to see that nothing changes afterwards.
    await running;
    await new Promise((r) => setTimeout(r, 1000));
    expect(controller.store.read(id).status).toBe('stopped');
    expect(controller.store.events(id).some((e) => e.type === 'time-limit-reached')).toBe(false);
  });

  it('leaves a passed run waiting for the decision after the limit would have expired', async () => {
    const controller = setup(fakeChecker([0]), undefined, { timeLimitSeconds: 5 });
    const id = await approved(controller);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      await controller.start(id);
      vi.advanceTimersByTime(10_000);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
    expect(controller.store.read(id).status).toBe('passed-awaiting-human');
    expect(controller.store.events(id).some((e) => e.type === 'time-limit-reached')).toBe(false);
  });
});

describe('component registry', () => {
  it('rejects an unsupported component at creation and creates no run', async () => {
    const controller = setup(fakeChecker([0]));
    const error = await controller.createRun({ component: 'modal', checkerDigest: snap.manifest.rootHash }).catch((e) => e);
    expect(error).toBeInstanceOf(ComponentError);
    expect(error.message).toBe('Unsupported component "modal". Supported components: button.');
    expect(controller.store.list()).toHaveLength(0);
  });

  it('accepts button, defaults a missing component and reads the legacy value as button', async () => {
    const controller = setup(fakeChecker([0]));
    const given = await controller.createRun({ checkerDigest: 'd' });
    expect(given.card.component).toBe('button');
    expect(parseCard({}).component).toBe('button');
    expect(parseCard({ component: 'Save button' }).component).toBe('button');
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
    run.approval = { ...run.approval!, cardHash: hashCard(run.card) };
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

describe('instruction', () => {
  const instruction = 'Label it Pay and make it red';
  const taskOf = (controller: FactoryController, id: string) => readFileSync(join(controller.store.dir(id), 'attempts', '1', 'task.md'), 'utf8');

  it('rejects an instruction over 2000 characters at creation and creates no run', async () => {
    const controller = setup(fakeChecker([0]));
    await expect(controller.createRun({ instruction: 'x'.repeat(2001), checkerDigest: 'd' })).rejects.toThrow(/instruction/);
    expect(controller.store.list()).toHaveLength(0);
  });

  it('puts the trimmed instruction on the card and drops a blank one', async () => {
    const controller = setup(fakeChecker([0]));
    expect((await controller.createRun({ instruction: ` ${instruction} `, checkerDigest: 'd' })).card).toStrictEqual({ component: 'button', instruction });
    expect((await controller.createRun({ instruction: '  ', checkerDigest: 'd' })).card).toStrictEqual({ component: 'button' });
  });

  it('voids the approval when the instruction changes', async () => {
    const controller = setup(fakeChecker([0]));
    const run = await controller.createRun({ instruction, checkerDigest: snap.manifest.rootHash });
    controller.submit(run.id);
    controller.approve(run.id, run.cardHash);
    expect(controller.edit(run.id, { component: 'button', instruction: 'Make it blue' }).status).toBe('awaiting-approval');
  });

  it('gives the instruction to the task text only; the checker does not receive it', async () => {
    const seen: string[] = [];
    const inner = fakeChecker([0]);
    const controller = setup(
      async (input) => (seen.push(JSON.stringify({ ...input, processes: undefined })), inner(input)),
      (input) => writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), 'changed'),
    );
    const run = await controller.createRun({ instruction, checkerDigest: snap.manifest.rootHash });
    controller.submit(run.id);
    controller.approve(run.id, run.cardHash);
    const finished = await controller.start(run.id);
    expect(finished.status).toBe('passed-awaiting-human');
    expect(taskOf(controller, run.id)).toContain(instruction);
    expect(seen).toHaveLength(1);
    expect(seen[0]).not.toContain(instruction);
  });

  it('refuses to start a run approved with fields the card no longer has, and starts no executor', async () => {
    let executors = 0;
    const controller = new FactoryController(loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir }), { checker: fakeChecker([0]), executorFor: () => (executors++, new StubExecutor()) });
    const id = await approved(controller);
    // What a run approved while cards had params looks like: the recorded hash covers fields that reading drops.
    const file = join(controller.store.dir(id), 'run.json');
    const stored = JSON.parse(readFileSync(file, 'utf8'));
    stored.card.params = { text: 'Pay' };
    stored.cardHash = stored.approval.cardHash = 'hash-of-the-card-with-params';
    writeFileSync(file, JSON.stringify(stored));
    await expect(controller.start(id)).rejects.toThrow(/Create and approve a new run/);
    expect(executors).toBe(0);
    expect(controller.store.read(id).status).toBe('approved');
  });
});

describe('claude executor environment', () => {
  const token = 'oauth-token-for-test-only';

  afterEach(() => vi.unstubAllEnvs());

  it('gives the CLI the token and the scrub request, and writes the token to no run file', async () => {
    vi.stubEnv('CLAUDE_CODE_OAUTH_TOKEN', token);
    vi.stubEnv('GITHUB_TOKEN', 'must-not-pass');
    const seen = join(runsDir, '..', `${basename(runsDir)}-env.txt`);
    const bin = join(repo.dir, '..', `${basename(repo.dir)}-claude.sh`);
    writeFileSync(bin, `#!/bin/sh\nenv > '${seen}'\necho '{"type":"result","result":"done","total_cost_usd":0.5,"usage":{}}'\n`, { mode: 0o755 });
    try {
      const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir, executor: 'claude', claudeBin: bin });
      const controller = new FactoryController(config, { checker: fakeChecker([0]) });
      const id = await approved(controller);
      await controller.start(id);
      const env = readFileSync(seen, 'utf8');
      expect(env).toContain(`CLAUDE_CODE_OAUTH_TOKEN=${token}`);
      expect(env).toContain('CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1');
      expect(env).not.toContain('GITHUB_TOKEN');
      const dir = controller.store.dir(id);
      const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
      expect(files.length).toBeGreaterThan(5);
      for (const f of files) expect(readFileSync(join(f.parentPath, f.name), 'utf8'), f.name).not.toContain(token);
      const record = readFileSync(join(dir, 'attempts', '1', 'isolation-record.json'), 'utf8');
      expect(record).toContain('CLAUDE_CODE_OAUTH_TOKEN');
    } finally {
      rmSync(seen, { force: true });
      rmSync(bin, { force: true });
    }
  });
});

describe('usage and activity', () => {
  const reported = { status: 'reported' as const, costUsd: 0.1, tokens: { input: 1, output: 2, cacheRead: null, cacheWrite: null } };
  const spending = (checker: CheckerRunner) =>
    new FactoryController(loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir }), {
      checker,
      executorFor: () => ({
        name: 'fake',
        run: async (input) => {
          input.onActivity?.({ action: 'edit', path: 'src/button/button.css' });
          return { exitCode: 0, spawnError: null, usage: reported };
        },
      }),
    });
  const activity = (controller: FactoryController, id: string) => controller.store.events(id).filter((e) => e.type === 'executor-activity').map((e) => e.data);

  it('records the usage and the activity of a passed attempt', async () => {
    const controller = spending(fakeChecker([0]));
    const run = await controller.start(await approved(controller));
    expect(run.attempts[0].usage).toEqual(reported);
    expect(activity(controller, run.id)).toEqual([{ attempt: 1, action: 'edit', path: 'src/button/button.css' }]);
  });

  it('keeps the usage of rejected attempts', async () => {
    const controller = spending(fakeChecker([1, 0]));
    const run = await controller.start(await approved(controller));
    expect(run.attempts.map((a) => [a.verdict, a.usage])).toEqual([['failed', reported], ['passed', reported]]);
    expect(activity(controller, run.id).map((d) => d.attempt)).toEqual([1, 2]);
  });

  it('reports activity while the CLI is still working, and records unknown usage when it is stopped', async () => {
    const bin = join(repo.dir, '..', `${basename(repo.dir)}-slow.sh`);
    const line = '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Read","input":{"file_path":"src/button/button.css"}}]}}';
    writeFileSync(bin, `#!/bin/sh\necho '${line}'\nsleep 30\n`, { mode: 0o755 });
    try {
      const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir, executor: 'claude', claudeBin: bin });
      const controller = new FactoryController(config, { checker: fakeChecker([0]) });
      const id = await approved(controller);
      const running = controller.start(id);
      await vi.waitFor(() => expect(activity(controller, id)).toEqual([{ attempt: 1, action: 'read', path: 'src/button/button.css' }]), { timeout: 5000 });
      expect(controller.store.events(id).some((e) => e.type === 'executor-finished')).toBe(false);
      controller.stop(id);
      const run = await running;
      expect(run.status).toBe('stopped');
      expect(run.attempts[0]).toMatchObject({ verdict: 'stopped', usage: { status: 'unknown' } });
    } finally {
      rmSync(bin, { force: true });
    }
  });

  it('records that the stub called no model', async () => {
    const controller = setup(fakeChecker([0]));
    const run = await controller.start(await approved(controller));
    expect(run.attempts[0].usage).toEqual({ status: 'no-model' });
  });

  it('reads an attempt recorded without usage', async () => {
    const controller = setup(fakeChecker([0]));
    const run = await controller.start(await approved(controller));
    delete run.attempts[0].usage;
    controller.store.save(run);
    expect(controller.store.read(run.id).attempts[0].usage).toBeUndefined();
  });
});

describe('instruction and an executor that changes nothing', () => {
  const capable = { name: 'fake', followsInstructions: true };

  async function run(exitCode: number, instruction: string | undefined, script: (workspaceDir: string) => void = () => {}) {
    const calls = { n: 0 };
    const config = loadConfig({ budgetUsd: 6, repoRoot: repo.dir, runsDir });
    const controller = new FactoryController(config, {
      checker: fakeChecker([0], { calls }),
      executorSetup: capable,
      executorFor: () => ({ name: 'fake', run: async (input) => { script(input.workspaceDir); return { exitCode, spawnError: null, usage: { status: 'unknown' } }; } }),
    });
    const created = await controller.createRun({ instruction });
    controller.submit(created.id);
    controller.approve(created.id, created.cardHash);
    return { run: await controller.start(created.id), calls, controller };
  }

  it.each([0, 1])('hands the run to a human without checking (exit code %i)', async (exitCode) => {
    const { run: ended, calls, controller } = await run(exitCode, 'Label it Pay');
    expect(ended.status).toBe('handed-to-human');
    expect(ended.note).toContain('changed nothing in the component');
    expect(ended.note).toContain(`exit code ${exitCode}`);
    expect(calls.n).toBe(0);
    expect(ended.attempts).toHaveLength(1);
    expect(ended.attempts[0]).toMatchObject({ verdict: null, checkerExitCode: null, executorExitCode: exitCode });
    expect(existsSync(join(controller.store.dir(ended.id), 'attempts', '1', 'report'))).toBe(false);
  });

  it('checks as usual once a file changed, whatever the exit code', async () => {
    const { run: ended, calls } = await run(1, 'Label it Pay', (dir) => writeFileSync(join(dir, 'src/button/note.txt'), 'x'));
    expect(ended.status).toBe('passed-awaiting-human');
    expect(calls.n).toBe(1);
  });

  it('checks the base commit when the card has no instruction', async () => {
    const { run: ended, calls } = await run(0, undefined);
    expect(ended.status).toBe('passed-awaiting-human');
    expect(calls.n).toBe(1);
  });

  it('reports an isolation violation even when the time limit expired in the same attempt', async () => {
    const config = loadConfig({ repoRoot: repo.dir, runsDir, timeLimitSeconds: 1 });
    const controller = new FactoryController(config, {
      checker: fakeChecker([0]),
      executorFor: () => new StubExecutor(async (input) => {
        const file = join(snap.snapshotDir, 'lib', 'checks.mjs');
        chmodSync(file, 0o644);
        writeFileSync(file, 'export const checks = [];\n');
        await input.processes.run({ command: 'sleep', args: ['30'], cwd: input.workspaceDir, env: { PATH: process.env.PATH ?? '' }, logFile: input.logFile });
      }),
    });
    expect((await controller.start(await approved(controller))).status).toBe('isolation-violation');
  });

  it('still reports an isolation violation first', async () => {
    const { run: ended } = await run(0, 'Label it Pay', () => {
      const file = join(snap.snapshotDir, 'lib', 'checks.mjs');
      chmodSync(file, 0o644);
      writeFileSync(file, 'export const checks = [];\n');
    });
    expect(ended.status).toBe('isolation-violation');
  });
});

describe('workspace and result', () => {
  /** Everything a run must leave as it was in the project repository. */
  const projectState = (): string =>
    ['for-each-ref', 'worktree list', 'rev-parse HEAD', 'status --porcelain', 'count-objects -v']
      .map((command) => execFileSync('git', command.split(' '), { cwd: repo.dir, encoding: 'utf8' }))
      .join('\n');
  const listing = (dir: string): string[] => readdirSync(dir).sort();
  const file = (controller: FactoryController, id: string, ...path: string[]) => join(controller.store.dir(id), ...path);

  async function run(script: StubScript, instruction?: string, checker: CheckerRunner = fakeChecker([0])) {
    const controller = setup(checker, script);
    const created = await controller.createRun({ instruction, checkerDigest: snap.manifest.rootHash });
    controller.submit(created.id);
    controller.approve(created.id, created.cardHash);
    return { run: await controller.start(created.id), controller };
  }

  it('gives the executor only the component, the stand and the build configuration', async () => {
    let seen: string[] = [];
    let source: string[] = [];
    await run((input) => {
      seen = listing(input.workspaceDir);
      source = listing(join(input.workspaceDir, 'src'));
    });
    expect(seen).toEqual(['demo', 'node_modules', 'package.json', 'src', 'tsconfig.json', 'vite.config.ts']);
    expect(source).toEqual(['button']);
  });

  it('leaves the project repository as it was', async () => {
    const before = projectState();
    const { run: ended } = await run((input) => writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), 'x'));
    expect(ended.status).toBe('passed-awaiting-human');
    expect(ended.branch).toBeUndefined();
    expect(projectState()).toBe(before);
  });

  it('records a diff without the checker', async () => {
    const { run: ended, controller } = await run((input) => writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), 'x'));
    const diff = readFileSync(file(controller, ended.id, 'attempts', '1', 'diff.patch'), 'utf8');
    expect(diff).toContain('src/button/note.txt');
    expect(diff).not.toContain('checker/');
  });

  it('records every line of a changed file, and compares a fix attempt with the one before', async () => {
    const lines = Array.from({ length: 100 }, (_, i) => `line ${i + 1}`);
    const controller = setup(fakeChecker([1, 0]), (input) => {
      const changed = [...lines];
      changed[49] = `changed by attempt ${input.attempt}`;
      writeFileSync(join(input.workspaceDir, 'src/button/long.txt'), changed.join('\n') + '\n');
    });
    const ended = await controller.start(await approved(controller));
    const patch = (attempt: number, name: string): string => readFileSync(file(controller, ended.id, 'attempts', String(attempt), name), 'utf8');
    for (const line of ['+line 1', '+changed by attempt 1', '+line 100']) expect(patch(1, 'full.patch').split('\n')).toContain(line);
    const second = patch(2, 'full.patch').split('\n');
    for (const line of [' line 1', '-changed by attempt 1', '+changed by attempt 2', ' line 100']) expect(second).toContain(line);
    expect(patch(2, 'diff.patch').split('\n')).not.toContain(' line 1');
  });

  it('still reads a run that was recorded with a branch', async () => {
    const { run: ended, controller } = await run(() => {});
    const record = file(controller, ended.id, 'run.json');
    writeFileSync(record, JSON.stringify({ ...JSON.parse(readFileSync(record, 'utf8')), branch: `factory/${ended.id}` }));
    expect(controller.store.read(ended.id)).toMatchObject({ status: 'passed-awaiting-human', branch: `factory/${ended.id}` });
  });

  it('stores every component file of a passed run, and nothing else', async () => {
    const { run: ended, controller } = await run((input) => writeFileSync(join(input.workspaceDir, 'src/button/README.md'), '# Button\n'));
    expect(listing(file(controller, ended.id, 'component'))).toEqual(['Button.test.tsx', 'Button.tsx', 'README.md', 'button.css']);
  });

  it('keeps a file the executor tried to hide with an ignore file', async () => {
    const { run: ended, controller } = await run((input) => {
      writeFileSync(join(input.workspaceDir, 'src/button/.gitignore'), 'icon.ts\n');
      writeFileSync(join(input.workspaceDir, 'src/button/icon.ts'), 'export {};\n');
    });
    expect(existsSync(file(controller, ended.id, 'component', 'icon.ts'))).toBe(true);
  });

  it('stores no component for a rejected run', async () => {
    const { run: ended, controller } = await run(() => {}, undefined, fakeChecker([1]));
    expect(ended.status).toBe('handed-to-human');
    expect(existsSync(file(controller, ended.id, 'component'))).toBe(false);
  });

  it('discards changes outside the component before checking', async () => {
    let stand = '';
    let added = true;
    const inner = fakeChecker([0]);
    await run(
      (input) => {
        writeFileSync(join(input.workspaceDir, 'demo/main.tsx'), 'changed');
        writeFileSync(join(input.workspaceDir, 'demo/extra.ts'), 'x');
        writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), 'x');
      },
      undefined,
      async (input) => {
        stand = readFileSync(join(input.workspaceDir, 'demo/main.tsx'), 'utf8');
        added = existsSync(join(input.workspaceDir, 'demo/extra.ts'));
        return inner(input);
      },
    );
    expect(stand).toBe(readFileSync(join(repo.dir, 'demo/main.tsx'), 'utf8'));
    expect(added).toBe(false);
  });

  it('never runs git configuration planted by the executor', async () => {
    const marker = join(runsDir, 'planted');
    const { run: ended } = await run((input) => {
      for (const dir of [input.workspaceDir, join(input.workspaceDir, 'src/button')]) {
        mkdirSync(join(dir, '.git'), { recursive: true });
        writeFileSync(join(dir, '.git', 'config'), `[core]\n\tfsmonitor = touch '${marker}'\n`);
      }
      writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), 'x');
    });
    expect(ended.status).toBe('passed-awaiting-human');
    expect(existsSync(marker)).toBe(false);
  });

  it.each([
    ['only the README', 'src/button/README.md'],
    ['only the stand', 'demo/main.tsx'],
  ])('counts %s as nothing changed for an instruction', async (_name, path) => {
    const calls = { n: 0 };
    const { run: ended } = await run((input) => writeFileSync(join(input.workspaceDir, path), 'x'), 'Label it Pay', fakeChecker([0], { calls }));
    expect(ended.status).toBe('handed-to-human');
    expect(calls.n).toBe(0);
  });

  it('asks for the README and names the component folder in the task', async () => {
    const { run: ended, controller } = await run(() => {});
    const task = readFileSync(file(controller, ended.id, 'attempts', '1', 'task.md'), 'utf8');
    expect(task).toContain('`src/button/README.md`');
    expect(task).toContain('Only changes inside this folder are kept');
  });
});
