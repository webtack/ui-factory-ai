import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadConfig } from '../../factory/config.ts';
import { FactoryController, type ControllerDeps } from '../../factory/controller.ts';
import type { Card } from '../../factory/core/card.ts';
import { headSha } from '../../factory/core/git.ts';
import type { RunRecord } from '../../factory/core/store.ts';
import { StubExecutor, type StubScript } from '../../factory/executors/stub.ts';
import { createSnapshot, readStoredManifest, snapshotRoot } from '../../factory/isolation/snapshot.ts';
import { assertSameCheckerHash, verifyDemoOutcome, type DemoReport } from './checks.ts';
import { exportEvidence } from './evidence.ts';

/** The requirement card of the demo: the same Save button card the factory examples use. */
const DEMO_CARD: Card = {
  title: 'Accessible Save button',
  component: 'Save button',
  requirements: [
    'Is a native <button> element with an accessible name',
    'Can be reached with Tab and activated once by Enter and by Space',
    'Shows a visible focus indicator',
    'A disabled button ignores clicks and is skipped by Tab',
    'Does not submit a surrounding form by accident',
  ],
};

/** What the evidence says about the seeded defect, as the task card allows and the spec requires. */
export const SEEDED_DEFECT_NOTE =
  'The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` ' +
  'and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.';

/** Options of {@link runDemo}. */
export interface DemoOptions {
  /** Checkout to run from; it must be clean and its `HEAD` is the corrected version. */
  repoRoot: string;
  /** Where the controller writes the run (git-ignored `runs/`). */
  runsDir: string;
  /** Where the evidence bundle is written (committed on purpose). */
  evidenceDir: string;
  /** Ref of the defective version. */
  defectRef: string;
  /** Run budget in US dollars; the stub calls no model, so nothing is spent. */
  budgetUsd: number;
  /** Replaces the controller's dependencies; tests use it to fake the browser checker. */
  deps?: ControllerDeps;
  /** Command line shown in the evidence. */
  demoCommand?: string;
}

/** Result of {@link runDemo}. */
export interface DemoResult {
  run: RunRecord;
  baseSha: string;
  defectSha: string;
  /** Problems against the spec; empty when the demo behaved as specified. */
  problems: string[];
}

const git = (cwd: string, args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/**
 * Builds the stub script: attempt 1 applies the files of the defective version, every later attempt
 * applies the corrected (base) version. Only the files the defective branch itself changed (its diff from the
 * merge base with `HEAD`) are touched, never the checker or the dependency manifests. The defective files are
 * taken whole, so the branch must be kept in step with `HEAD` for those files.
 */
function versionScript(repoRoot: string, baseSha: string, defectSha: string): StubScript {
  const mergeBase = git(repoRoot, ['merge-base', baseSha, defectSha]);
  const changed = git(repoRoot, ['diff', '--name-only', '-z', mergeBase, defectSha]).split('\0').filter(Boolean);
  const forbidden = changed.filter((f) => f.startsWith('checker/') || f === 'package.json' || f === 'package-lock.json');
  if (forbidden.length) throw new Error(`The defective version changes protected files: ${forbidden.join(', ')}.`);
  if (!changed.length) throw new Error('The defective version does not change any file.');
  return ({ attempt, workspaceDir }) => {
    const ref = attempt === 1 ? defectSha : baseSha;
    for (const file of changed) {
      const target = join(workspaceDir, file);
      let content: Buffer | null = null;
      try {
        content = execFileSync('git', ['show', `${ref}:${file}`], { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
      } catch {
        content = null; // the file does not exist in that version
      }
      if (content === null) rmSync(target, { force: true });
      else {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, content);
      }
    }
  };
}

/** Returns the approved checker digest for `sha`, creating the snapshot when it does not exist yet. */
function checkerDigest(repoRoot: string, sha: string): string {
  const stored = existsSync(join(snapshotRoot(repoRoot, sha), 'manifest.json'));
  return (stored ? readStoredManifest(repoRoot, sha) : createSnapshot({ repoRoot, sha }).manifest).rootHash;
}

/**
 * Runs the seeded-defect demo and exports its evidence.
 *
 * One factory run, two attempts, one checker snapshot: attempt 1 applies the defective version and must be
 * rejected for `focus-reachable`; attempt 2 applies the corrected version and must pass. The run ends as
 * `passed-awaiting-human`; this function never accepts it. The "approval" of the card and the checker digest
 * is automatic here because the demo is a recorded scenario, not a real order.
 *
 * @throws {Error} when the tree is dirty, the defect ref is unknown, or the controller refuses to start.
 * @example
 * const { problems } = await runDemo({ repoRoot: '.', runsDir: 'runs', evidenceDir: 'evidence', defectRef: 'demo/defect', budgetUsd: 5 });
 */
export async function runDemo(options: DemoOptions): Promise<DemoResult> {
  const repoRoot = resolve(options.repoRoot);
  const baseSha = headSha(repoRoot);
  let defectSha: string;
  try {
    defectSha = git(repoRoot, ['rev-parse', '--verify', `${options.defectRef}^{commit}`]);
  } catch {
    throw new Error(`The defective version "${options.defectRef}" does not exist in ${repoRoot}. Fetch the branch first (see docs/demo.md).`);
  }
  const script = versionScript(repoRoot, baseSha, defectSha);
  const config = loadConfig({ budgetUsd: options.budgetUsd, repoRoot, runsDir: resolve(repoRoot, options.runsDir), executor: 'stub' });
  const controller = new FactoryController(config, { executorFor: () => new StubExecutor(script), ...options.deps });

  const created = await controller.createRun({ order: 'Seeded defect demo: Save button', card: DEMO_CARD, checkerDigest: checkerDigest(repoRoot, baseSha) });
  controller.submit(created.id);
  controller.approve(created.id, created.cardHash);
  const run = await controller.start(created.id);

  const runDir = controller.store.dir(run.id);
  const reports: Record<number, DemoReport | null> = {};
  for (const attempt of run.attempts) {
    const file = join(runDir, 'attempts', String(attempt.number), 'report', 'report.json');
    reports[attempt.number] = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as DemoReport) : null;
  }
  const problems = verifyDemoOutcome(run, reports);

  const [first, second] = run.attempts;
  if (first?.sha && second?.sha) {
    exportEvidence({
      run, runDir, evidenceDir: resolve(repoRoot, options.evidenceDir),
      demoCommand: options.demoCommand ?? 'npm run demo',
      seededDefectNote: SEEDED_DEFECT_NOTE,
      attempts: [
        { label: 'defective', title: 'Defective version (div button)', number: 1, attemptSha: first.sha, sourceSha: defectSha, sourceName: options.defectRef },
        { label: 'corrected', title: 'Corrected version (native button)', number: 2, attemptSha: second.sha, sourceSha: baseSha, sourceName: 'HEAD' },
      ],
    });
  }
  return { run, baseSha, defectSha, problems };
}

/**
 * CLI of `npm run demo`: runs the demo, prints both verdicts and exits `0` only when the demo behaved as specified.
 *
 * @example
 * npm run demo -- --repo . --defect-ref demo/defect
 */
async function main(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: { repo: { type: 'string', default: '.' }, runs: { type: 'string', default: 'runs' }, evidence: { type: 'string', default: 'evidence' }, 'defect-ref': { type: 'string', default: 'demo/defect' }, budget: { type: 'string', default: '5' } },
  });
  try {
    const result = await runDemo({
      repoRoot: values.repo as string, runsDir: values.runs as string, evidenceDir: values.evidence as string,
      defectRef: values['defect-ref'] as string, budgetUsd: Number(values.budget),
    });
    for (const a of result.run.attempts) console.log(`attempt ${a.number}: ${a.verdict} (checker exit ${a.checkerExitCode}) sha=${a.sha?.slice(0, 12)}`);
    console.log(`run status: ${result.run.status}`);
    try {
      console.log(`checker manifest hash (same for both attempts): ${assertSameCheckerHash(result.run.attempts)}`);
    } catch {
      // reported below as a problem
    }
    console.log(`evidence: ${resolve(values.repo as string, values.evidence as string)}/INDEX.md`);
    if (result.problems.length) {
      console.error(`The demo did NOT behave as specified:\n- ${result.problems.join('\n- ')}`);
      return 1;
    }
    console.log('Demo OK: the defect was rejected for focus-reachable and the corrected version passed the same checker. Not accepted: a human decides.');
    return 0;
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  process.exit(await main(process.argv.slice(2)));
}
