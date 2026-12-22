// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CheckerReport, CheckerRunner } from '../../factory/core/checker.ts';
import type { AttemptRecord, RunRecord } from '../../factory/core/store.ts';
import { createFixtureRepo, type FixtureRepo } from '../../factory/isolation/fixture.ts';
import { removeSnapshot } from '../../factory/isolation/snapshot.ts';
import { assertSameCheckerHash, verifyDemoOutcome, type DemoReport } from './checks.ts';
import { runDemo } from './run-demo.ts';

const attempt = (number: number, over: Partial<AttemptRecord> = {}): AttemptRecord => ({
  number, sha: `sha${number}`, reportSha: `sha${number}`, invalid: false, checkerCommand: 'cmd', checkerExitCode: number === 1 ? 1 : 0,
  checkerManifestHash: 'hash-a', executorExitCode: 0, verdict: number === 1 ? 'failed' : 'passed', startedAt: '', finishedAt: '', ...over,
});
const runOf = (attempts: AttemptRecord[], status = 'passed-awaiting-human'): RunRecord => ({ id: 'run-1', status, attempts }) as unknown as RunRecord;
const failing: DemoReport = { verdict: 'failed', checks: [{ id: 'focus-reachable', status: 'failed', reason: 'not reachable' }] };
const passing: DemoReport = { verdict: 'passed', checks: [{ id: 'focus-reachable', status: 'passed', reason: null }, { id: 'a11y-scan', status: 'passed', reason: null }] };

describe('assertSameCheckerHash', () => {
  it('returns the shared hash when the attempts used one snapshot', () => {
    expect(assertSameCheckerHash([attempt(1), attempt(2)])).toBe('hash-a');
  });
  it('fails when the snapshot differs between attempts', () => {
    expect(() => assertSameCheckerHash([attempt(1), attempt(2, { checkerManifestHash: 'hash-b' })])).toThrow(/different checker snapshots/);
  });
  it('fails when a hash was not recorded', () => {
    expect(() => assertSameCheckerHash([attempt(1), attempt(2, { checkerManifestHash: null })])).toThrow(/no checker manifest hash/);
  });
});

describe('verifyDemoOutcome', () => {
  it('accepts the specified outcome', () => {
    expect(verifyDemoOutcome(runOf([attempt(1), attempt(2)]), { 1: failing, 2: passing })).toEqual([]);
  });
  it('reports a defect that was rejected for another reason', () => {
    const other: DemoReport = { verdict: 'failed', checks: [{ id: 'a11y-scan', status: 'failed', reason: 'x' }] };
    expect(verifyDemoOutcome(runOf([attempt(1), attempt(2)]), { 1: other, 2: passing }).join('\n')).toMatch(/focus-reachable should be "failed"/);
  });
  it('reports a corrected report that still contains a visual-reference check', () => {
    const withVisual: DemoReport = { ...passing, checks: [...passing.checks, { id: 'visual-reference', status: 'not-run', reason: 'x' }] };
    expect(verifyDemoOutcome(runOf([attempt(1), attempt(2)]), { 1: failing, 2: withVisual }).join('\n')).toMatch(/no visual-reference check/);
  });
  it('reports an environment error instead of treating it as a rejection', () => {
    const run = runOf([attempt(1, { checkerExitCode: 2, verdict: 'error' }), attempt(2)]);
    expect(verifyDemoOutcome(run, { 1: failing, 2: passing }).join('\n')).toMatch(/Attempt 1 should be rejected/);
  });
  it('reports a differing checker hash and a wrong final status', () => {
    const run = runOf([attempt(1), attempt(2, { checkerManifestHash: 'hash-b' })], 'handed-to-human');
    const text = verifyDemoOutcome(run, { 1: failing, 2: passing }).join('\n');
    expect(text).toMatch(/different checker snapshots/);
    expect(text).toMatch(/passed-awaiting-human/);
  });
});

describe('runDemo (fixture repository, fake browser checker)', () => {
  let repo: FixtureRepo;
  let work: string;
  beforeEach(() => {
    repo = createFixtureRepo();
    work = mkdtempSync(join(tmpdir(), 'demo-test-'));
    const git = (...args: string[]): string => execFileSync('git', args, { cwd: repo.dir, encoding: 'utf8' }).trim();
    mkdirSync(join(repo.dir, 'src/button'), { recursive: true });
    writeFileSync(join(repo.dir, 'src/button/Button.tsx'), 'export const Button = "native";\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'button');
    git('checkout', '-q', '-b', 'demo/defect');
    writeFileSync(join(repo.dir, 'src/button/Button.tsx'), 'export const Button = "DEFECT div";\n');
    git('commit', '-q', '-am', 'defect');
    git('checkout', '-q', '-');
    writeFileSync(join(repo.dir, '.git/info/exclude'), 'runs/\n'); // the project ignores run records
  });
  afterEach(() => {
    removeSnapshot(repo.dir, execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo.dir, encoding: 'utf8' }).trim());
    rmSync(repo.dir, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  });

  /** Fake checker: rejects a workspace whose button contains DEFECT, like focus-reachable would. */
  const checker: CheckerRunner = async ({ workspaceDir, reportDir }) => {
    const defective = readFileSync(join(workspaceDir, 'src/button/Button.tsx'), 'utf8').includes('DEFECT');
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workspaceDir, encoding: 'utf8' }).trim();
    const report: CheckerReport = {
      verdict: defective ? 'failed' : 'passed', exitCode: defective ? 1 : 0, commit: { sha, dirty: false }, command: 'fake checker',
      checks: [
        { id: 'focus-reachable', status: defective ? 'failed' : 'passed', reason: defective ? 'not reachable by Tab' : null },
        { id: 'a11y-scan', status: 'passed', reason: null },
      ],
    };
    mkdirSync(reportDir, { recursive: true });
    writeFileSync(join(reportDir, 'report.json'), JSON.stringify(report));
    writeFileSync(join(reportDir, 'report.md'), '# fake\n');
    return { exitCode: report.exitCode, command: 'fake checker', reportDir, report, stopped: false };
  };

  it('rejects the defect, passes the fix with one checker hash, and summarises it in the run directory', async () => {
    const result = await runDemo({ repoRoot: repo.dir, runsDir: 'runs', defectRef: 'demo/defect', budgetUsd: 3, deps: { checker } });
    expect(result.problems).toEqual([]);
    expect(result.run.status).toBe('passed-awaiting-human');
    expect(result.run.attempts.map((a) => a.verdict)).toEqual(['failed', 'passed']);
    expect(result.runDir).toBe(join(repo.dir, 'runs', result.run.id));

    const summary = readFileSync(join(result.runDir, 'demo.md'), 'utf8');
    expect(summary).toContain('Seeded defect');
    expect(summary).not.toContain(result.run.id);
    expect(summary).toContain('## Attempt 1: Defective version');
    expect(summary).toContain('## Attempt 2: Corrected version');
    expect(summary).toContain(`\`demo/defect\` @ \`${result.defectSha}\``);
    expect(summary).toContain(`\`HEAD\` @ \`${result.baseSha}\``);
    expect(summary).toContain('- Failed checks: `focus-reachable`');
    expect(summary).toContain('- Failed checks: none');
    for (const attempt of result.run.attempts) {
      expect(summary).toContain(`- Verified commit: \`${attempt.sha}\``);
      expect(summary).toContain('- Checker command: `fake checker`');
      expect(summary.match(new RegExp(attempt.checkerManifestHash as string, 'g'))).toHaveLength(2);
      for (const file of ['report/report.json', 'report/report.md', 'isolation-record.json']) {
        expect(existsSync(join(result.runDir, 'attempts', String(attempt.number), file)), file).toBe(true);
      }
    }
    // Apart from the ignored run records and the checker snapshot, the checkout is unchanged.
    const status = execFileSync('git', ['status', '--porcelain', '--ignored'], { cwd: repo.dir, encoding: 'utf8' });
    expect(status.trim().split('\n').sort()).toEqual(['!! .factory/', '!! node_modules', '!! runs/', '?? evidence/']);
    expect(result.evidenceDir).toBe(join(repo.dir, 'evidence'));
    expect(readFileSync(join(repo.dir, 'evidence', 'demo.md'), 'utf8')).toBe(summary);
  });

  const demo = (over: Partial<Parameters<typeof runDemo>[0]> = {}) =>
    runDemo({ repoRoot: repo.dir, runsDir: 'runs', defectRef: 'demo/defect', budgetUsd: 3, deps: { checker }, ...over });

  /** Puts an earlier record into `evidence/`. */
  const oldRecord = (): void => {
    mkdirSync(join(repo.dir, 'evidence'));
    writeFileSync(join(repo.dir, 'evidence', 'old.txt'), 'old');
  };

  it('refuses to start over an existing record without overwrite and creates no run', async () => {
    oldRecord();
    await expect(demo()).rejects.toThrow(/--overwrite/);
    expect(existsSync(join(repo.dir, 'runs'))).toBe(false);
    expect(readdirSync(join(repo.dir, 'evidence'))).toEqual(['old.txt']);
  });

  it('replaces the whole record with overwrite', async () => {
    oldRecord();
    const result = await demo({ overwrite: true });
    expect(result.problems).toEqual([]);
    expect(existsSync(join(repo.dir, 'evidence', 'old.txt'))).toBe(false);
    expect(readFileSync(join(repo.dir, 'evidence', 'demo.md'), 'utf8')).toContain('npm run demo -- --overwrite');
    expect(readFileSync(join(repo.dir, 'evidence', 'run.json'), 'utf8')).toContain(result.run.id);
  });

  it('leaves the record unchanged when the demo does not behave as specified', async () => {
    oldRecord();
    // The corrected version is "defective" too, so the second attempt is rejected.
    writeFileSync(join(repo.dir, 'src/button/Button.tsx'), 'export const Button = "DEFECT too";\n');
    execFileSync('git', ['commit', '-q', '-m', 'broken base', '--', 'src/button'], { cwd: repo.dir });
    const result = await demo({ overwrite: true });
    expect(result.problems).not.toEqual([]);
    expect(result.evidenceDir).toBeNull();
    expect(readdirSync(join(repo.dir, 'evidence'))).toEqual(['old.txt']);
  });

  it('fails clearly when the defective ref does not exist', async () => {
    await expect(runDemo({ repoRoot: repo.dir, runsDir: join(work, 'runs'), defectRef: 'nope', budgetUsd: 3, deps: { checker } })).rejects.toThrow(/does not exist/);
  });
});
