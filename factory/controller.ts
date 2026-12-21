import { existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Card, parseCard, renderTask } from './core/card.ts';
import { approveCard, editCard, submitForApproval } from './core/approval.ts';
import { renderFeedback, runSnapshotChecker, type CheckerRunner } from './core/checker.ts';
import { commitAttempt, diffBetween, dirtyFiles, headSha, prepareWorkspace } from './core/git.ts';
import { capturePreview } from './core/preview.ts';
import { ProcessTracker } from './core/process.ts';
import { assertSupportedComponent, ComponentError, type ComponentInfo, listComponentsAtHead, listComponentsInDir, resolveDemoParams, validateCardParams } from './core/registry.ts';
import { afterRejection } from './core/states.ts';
import { type AttemptRecord, type RunRecord, RunStore } from './core/store.ts';
import type { FactoryConfig } from './config.ts';
import type { Executor } from './executors/types.ts';
import { ClaudeExecutor } from './executors/claude.ts';
import { StubExecutor } from './executors/stub.ts';
import { runGuarded } from './isolation/guard.ts';
import type { DigestSource } from './isolation/record.ts';
import { assertApprovedDigest, DigestMismatchError, verifyManifest } from './isolation/manifest.ts';
import { generatePolicy, type ExecutorPolicy } from './isolation/policy.ts';
import { createSnapshot, createWorkspace, readStoredManifest, removeWorkspace, snapshotRoot } from './isolation/snapshot.ts';
import { planCard, type Generate } from './planner.ts';

/** Pieces that tests replace. */
export interface ControllerDeps {
  /** Chooses the executor for a run; defaults to the one named in the configuration. */
  executorFor?: (policy: ExecutorPolicy, settingsFile: string) => Executor;
  /** Runs the checker; defaults to the pinned snapshot checker. */
  checker?: CheckerRunner;
  /** Text generator for the planner; without it only manual cards are possible. */
  generate?: Generate;
}

/** Input of {@link FactoryController.createRun}. */
export interface CreateRunInput {
  /** Free-text order. */
  order: string;
  /** A card written by hand. When given, the planner is bypassed. */
  card?: Card;
  /**
   * Registry key of the component to build (default `button`). With a hand-written `card` it must equal the
   * card's component. The planner is told to plan for this component.
   */
  component?: string;
  /**
   * Params chosen on the order for a card the planner drafts (they replace any `params` the planner proposed).
   * A hand-written `card` carries its own params, so this is ignored for it. Validated against the component.
   */
  params?: Record<string, string>;
  /**
   * Root hash of the checker snapshot a human approved. When omitted, the controller computes it from the
   * snapshot of `HEAD` (source `auto`); that records which checker was used but is not a human review.
   */
  checkerDigest?: string;
}

/**
 * Orchestrates runs: approval gate, attempts, checker, limits, stop and the human decision.
 *
 * One run at a time (file persistence is not concurrency-safe). The controller never merges,
 * publishes or releases; acceptance is recorded only by {@link decide}.
 *
 * @example
 * const controller = new FactoryController(config);
 * const run = await controller.createRun({ order, card }); // digest computed from HEAD (source 'auto')
 * controller.submit(run.id);
 * controller.approve(run.id, run.cardHash);
 * await controller.start(run.id);
 */
export class FactoryController {
  readonly store: RunStore;
  private readonly config: FactoryConfig;
  private readonly deps: ControllerDeps;
  private active: { id: string; processes: ProcessTracker } | null = null;

  constructor(config: FactoryConfig, deps: ControllerDeps = {}) {
    this.config = config;
    this.deps = deps;
    this.store = new RunStore(config.runsDir);
  }

  /** Id of the run in progress, if any. */
  get activeRunId(): string | null {
    return this.active?.id ?? null;
  }

  /**
   * Creates a run in `draft`. With `card` the planner is bypassed; otherwise the planner drafts it.
   *
   * Without `checkerDigest` the working tree must be clean; the snapshot of `HEAD` is created (or reused)
   * and its manifest root hash becomes the run's digest with source `auto`.
   *
   * The card's component must be supported by the checker at `HEAD`; no run is created otherwise.
   *
   * @throws {ComponentError} when the component is not supported, or differs from `input.component`.
   * @throws {PlannerError} when the planner output is invalid; create the run again with a hand-written card.
   * @throws {Error} when no digest is supplied and the tree is dirty or the snapshot cannot be created.
   * @example
   * await controller.createRun({ order, card });                       // digest source: auto
   * await controller.createRun({ order, card, checkerDigest: 'abc…' }); // digest source: supplied
   */
  async createRun(input: CreateRunInput): Promise<RunRecord> {
    // Validate the component first: it is cheap and needs neither a snapshot nor a clean tree.
    const supported = this.listComponents();
    if (input.card && input.component !== undefined && input.card.component !== input.component) {
      throw new ComponentError(`Component "${input.component}" differs from the card's component "${input.card.component}".`);
    }
    const requested = assertSupportedComponent(input.card?.component ?? input.component ?? 'button', supported);
    validateCardParams(input.card ? input.card.params : input.params, requested);
    let digest = input.checkerDigest;
    let source: DigestSource = 'supplied';
    if (digest === undefined) {
      const repo = this.config.repoRoot;
      const dirty = dirtyFiles(repo);
      if (dirty.length) throw new Error(`Refused: the working tree has uncommitted changes (${dirty.length} paths, first: ${dirty[0]}). Commit or stash them, or pass an explicit checker digest.`);
      const sha = headSha(repo);
      const stored = existsSync(join(snapshotRoot(repo, sha), 'manifest.json'));
      digest = (stored ? readStoredManifest(repo, sha) : createSnapshot({ repoRoot: repo, sha }).manifest).rootHash;
      source = 'auto';
    }
    let card = input.card;
    if (!card) {
      if (!this.deps.generate) throw new Error('No planner is configured; provide a card.');
      card = await planCard(input.order, this.deps.generate, requested);
      if (input.params) card = { ...card, params: input.params };
    }
    // A planned card could name another component than the one asked for; it is checked like a hand-written one.
    assertSupportedComponent(card.component, supported);
    validateCardParams(card.params, requested);
    if (card.component !== requested.id) throw new ComponentError(`The planned card names component "${card.component}", not the requested "${requested.id}".`);
    return this.store.create({
      order: input.order,
      card,
      limits: { maxFixAttempts: this.config.maxFixAttempts, budgetUsd: this.config.budgetUsd },
      checkerDigest: digest,
      checkerDigestSource: source,
    });
  }

  /** `draft` -> `awaiting-approval`. */
  submit(id: string): RunRecord {
    return submitForApproval(this.store, id);
  }

  /** Approves one card version (its hash). */
  approve(id: string, cardHash: string): RunRecord {
    return approveCard(this.store, id, cardHash);
  }

  /** The components the checker supports, read from `HEAD` (no snapshot and no clean tree needed). */
  listComponents(): ComponentInfo[] {
    return listComponentsAtHead(this.config.repoRoot);
  }

  /**
   * Edits the card; a previous approval becomes void.
   *
   * @throws {ComponentError} when the card's component is not supported; the run is left unchanged.
   */
  edit(id: string, card: Card): RunRecord {
    const parsed = parseCard(card);
    validateCardParams(parsed.params, assertSupportedComponent(parsed.component, this.listComponents()));
    return editCard(this.store, id, parsed);
  }

  /** Records the human decision on a run whose checks passed. */
  decide(id: string, decision: 'accept' | 'decline'): RunRecord {
    const run = this.store.apply(id, decision, { decidedBy: 'human' });
    writeFileSync(join(this.store.dir(id), 'decision.json'), JSON.stringify({ decision, at: new Date().toISOString() }, null, 2) + '\n');
    return run;
  }

  /**
   * Stops a run: ends running processes (whole process groups) and starts no later stage.
   * A run that is not executing is stopped directly.
   */
  stop(id: string): RunRecord {
    this.store.log(id, 'stop-requested');
    if (this.active?.id === id) {
      this.active.processes.stopAll();
      return this.store.read(id);
    }
    return this.store.apply(id, 'stop');
  }

  /** Per-attempt budget: the run budget split evenly over the maximum number of attempts. */
  attemptBudget(): number {
    return Number((this.config.budgetUsd / (1 + this.config.maxFixAttempts)).toFixed(4));
  }

  /**
   * Starts an approved run and resolves when it reaches a final or waiting status.
   *
   * Refuses (the run stays `approved`) when another run is active, the tree is dirty, the checker
   * snapshot does not match the approved digest, or the pinned snapshot does not support the card's component.
   *
   * @throws {Error} on refusal; no executor is started.
   */
  async start(id: string): Promise<RunRecord> {
    const run = this.store.read(id);
    if (run.status !== 'approved') throw new Error(`Run ${id} is "${run.status}", not "approved"; it cannot start.`);
    if (!(this.config.budgetUsd > 0)) throw new Error('Refused: no budget limit is configured.');
    if (this.active) throw new Error(`Run ${this.active.id} is already in progress; one run at a time.`);
    const refuse = (message: string): never => {
      this.store.log(id, 'start-refused', { reason: message });
      throw new Error(message);
    };

    const repo = this.config.repoRoot;
    const dirty = dirtyFiles(repo);
    if (dirty.length) refuse(`Refused: the working tree has uncommitted changes (${dirty.length} paths, first: ${dirty[0]}). Commit or stash them first.`);
    const baseSha = headSha(repo);

    // The approved digest is checked before anything starts.
    let snapshotDir: string;
    let manifest;
    try {
      const existing = existsSync(join(snapshotRoot(repo, baseSha), 'manifest.json'));
      const snap = existing ? null : createSnapshot({ repoRoot: repo, sha: baseSha });
      manifest = snap ? snap.manifest : readStoredManifest(repo, baseSha);
      snapshotDir = join(snapshotRoot(repo, baseSha), 'checker');
      const current = verifyManifest(manifest, { snapshotDir, repoRoot: repo });
      assertApprovedDigest(current.rootHash, run.checkerDigest);
      if (!current.ok) throw new Error(`Checker snapshot does not match its manifest (modified ${current.modified.length}, added ${current.added.length}, removed ${current.removed.length}).`);
    } catch (error) {
      return refuse(error instanceof DigestMismatchError ? `Refused: ${error.message}` : `Refused: ${(error as Error).message}`);
    }

    // The pinned snapshot is the authority on supported components (the card may have been checked against a different HEAD).
    let component: ComponentInfo;
    try {
      component = assertSupportedComponent(run.card.component, listComponentsInDir(snapshotDir));
      validateCardParams(run.card.params, component);
    } catch (error) {
      return refuse(`Refused: ${(error as Error).message} (checker snapshot ${baseSha.slice(0, 12)})`);
    }

    const processes = new ProcessTracker();
    this.active = { id, processes };
    const branch = `factory/${id}`;
    const runDir = this.store.dir(id);
    const workspaceDir = join(realpathSync(mkdtempSync(join(tmpdir(), 'factory-ws-'))), 'workspace');
    try {
      const started = this.store.read(id);
      started.baseSha = baseSha;
      started.branch = branch;
      this.store.save(started);
      this.store.log(id, 'run-started', { baseSha, branch, checkerManifestHash: manifest.rootHash, params: run.card.params ?? null });
      createWorkspace({ repoRoot: repo, sha: baseSha, workspaceDir });
      prepareWorkspace(workspaceDir, repo, branch);
      await this.attempts({ id, runDir, workspaceDir, snapshotDir, manifestHash: manifest.rootHash, manifest, baseSha, processes, component });
    } finally {
      this.active = null;
      try {
        removeWorkspace(repo, workspaceDir);
      } catch {
        // The workspace may already be gone; the branch holds the committed attempts.
      }
    }
    return this.store.read(id);
  }

  /** The attempt loop: initial attempt plus fix attempts, bounded by `maxFixAttempts`. */
  private async attempts(ctx: {
    id: string;
    runDir: string;
    workspaceDir: string;
    snapshotDir: string;
    manifestHash: string;
    manifest: import('./isolation/manifest.ts').Manifest;
    baseSha: string;
    processes: ProcessTracker;
    component: ComponentInfo;
  }): Promise<void> {
    const { id, runDir, workspaceDir, processes } = ctx;
    const task = renderTask(this.store.read(id).card, ctx.component);
    let feedback: string | null = null;
    let previousSha = ctx.baseSha;
    let counted = 0;

    for (let number = 1; ; number++) {
      if (processes.isStopped) return void this.store.apply(id, 'stop');
      this.store.apply(id, number === 1 ? 'start' : 'retry', { attempt: number });
      const dir = join(runDir, 'attempts', String(number));
      mkdirSync(dir, { recursive: true });
      const taskFile = join(dir, 'task.md');
      writeFileSync(taskFile, task);
      const feedbackFile = feedback ? join(dir, 'feedback.md') : null;
      if (feedback && feedbackFile) writeFileSync(feedbackFile, feedback);

      const attempt: AttemptRecord = {
        number, sha: null, reportSha: null, invalid: false, checkerCommand: null, checkerExitCode: null,
        checkerManifestHash: ctx.manifestHash, executorExitCode: null, verdict: null,
        startedAt: new Date().toISOString(), finishedAt: null,
      };
      const saveAttempt = (): void => {
        const run = this.store.read(id);
        run.attempts = [...run.attempts.filter((a) => a.number !== number), attempt];
        this.store.save(run);
      };
      saveAttempt();

      const policy = generatePolicy({
        workspaceDir, repoRoot: this.config.repoRoot, snapshotDir: ctx.snapshotDir,
        sourceEnv: process.env, extraEnvAllow: this.config.executorEnvAllow,
      });
      const executor = this.executorFor(policy, join(dir, 'settings.json'));
      let spawnError: string | null = null;
      let checkerExit: number | null = null;
      let reportSha: string | null = null;
      let reportInvalid: string | null = null;
      let reportForFeedback = null as import('./core/checker.ts').CheckerReport | null;

      const outcome = await runGuarded({
        repoRoot: this.config.repoRoot, sha: ctx.baseSha, snapshotDir: ctx.snapshotDir, manifest: ctx.manifest,
        approvedDigest: this.store.read(id).checkerDigest, approvedDigestSource: this.store.read(id).checkerDigestSource ?? 'supplied', policy, evidenceDir: dir,
        executor: async () => {
          this.store.log(id, 'executor-started', { attempt: number, executor: executor.name });
          const result = await executor.run({
            attempt: number, workspaceDir, task, taskFile, feedback, feedbackFile,
            params: resolveDemoParams(this.store.read(id).card.params, ctx.component),
            logFile: join(dir, 'executor.log'), processes, budgetUsd: this.attemptBudget(),
          });
          attempt.executorExitCode = result.exitCode;
          spawnError = result.spawnError;
          this.store.log(id, 'executor-finished', { attempt: number, exitCode: result.exitCode, spawnError: result.spawnError });
        },
        checker: async () => {
          if (processes.isStopped || spawnError) return;
          attempt.sha = commitAttempt(workspaceDir, number, id);
          writeFileSync(join(dir, 'sha.txt'), attempt.sha + '\n');
          writeFileSync(join(dir, 'diff.patch'), diffBetween(workspaceDir, previousSha, attempt.sha));
          saveAttempt();
          this.store.apply(id, 'executor-done', { attempt: number, sha: attempt.sha });
          const reportDir = join(dir, 'report');
          const run = await (this.deps.checker ?? runSnapshotChecker)({
            snapshotDir: ctx.snapshotDir, component: this.store.read(id).card.component, params: this.store.read(id).card.params, workspaceDir, reportDir, logFile: join(dir, 'checker.log'), processes,
          });
          if (run.stopped) return;
          checkerExit = run.exitCode;
          attempt.checkerCommand = run.command;
          attempt.checkerExitCode = run.exitCode;
          reportSha = run.report?.commit.sha ?? null;
          // Readable progress for the panel: one event per check, in report order.
          for (const check of run.report?.checks ?? []) {
            this.store.log(id, 'check-result', { attempt: number, check: check.id, status: check.status, reason: check.reason });
          }
          if (capturePreview(workspaceDir, dir)) this.store.log(id, 'preview-ready', { attempt: number });
          reportForFeedback = run.report;
          if (checkerExit === 0 || checkerExit === 1) {
            if (reportSha !== attempt.sha) {
              reportInvalid = `report SHA ${reportSha ?? 'none'} differs from attempt SHA ${attempt.sha}`;
            }
          }
        },
      });

      attempt.reportSha = reportSha;
      attempt.finishedAt = new Date().toISOString();
      const finish = (verdict: AttemptRecord['verdict']): void => {
        attempt.verdict = verdict;
        saveAttempt();
      };

      if (processes.isStopped) {
        finish('stopped');
        return void this.store.apply(id, 'stop');
      }
      if (spawnError) {
        finish('error');
        return void this.store.apply(id, 'check-error', { attempt: number, reason: `executor could not start: ${spawnError}` });
      }
      if (!outcome.checkerRan) {
        finish('error');
        this.store.log(id, 'isolation-violation', { attempt: number, result: outcome.status, differences: outcome.record.differences });
        return void this.store.apply(id, 'isolation-violation', { attempt: number, result: outcome.status });
      }
      if (reportInvalid) {
        attempt.invalid = true;
        finish('invalid');
        this.store.log(id, 'attempt-invalid', { attempt: number, reason: reportInvalid });
      } else if (checkerExit === 0) {
        finish('passed');
        return void this.store.apply(id, 'check-passed', { attempt: number, sha: attempt.sha });
      } else if (checkerExit === 1) {
        finish('failed');
      } else {
        // Exit code 2 (or no exit code): the checker could not run. Not a defect, not a consumed attempt.
        finish('error');
        return void this.store.apply(id, 'check-error', { attempt: number, exitCode: checkerExit });
      }

      counted++;
      this.store.apply(id, 'check-failed', { attempt: number, invalid: attempt.invalid });
      if (afterRejection(counted, this.config.maxFixAttempts) === 'give-up') {
        this.store.log(id, 'attempt-limit-reached', { attempts: counted, maxFixAttempts: this.config.maxFixAttempts });
        return void this.store.apply(id, 'give-up', { attempts: counted });
      }
      // Next attempt gets failing check ids and reasons only; never checker files.
      feedback = renderFeedback(reportForFeedback, reportInvalid);
      previousSha = attempt.sha ?? previousSha;
    }
  }

  private executorFor(policy: ExecutorPolicy, settingsFile: string): Executor {
    if (this.deps.executorFor) return this.deps.executorFor(policy, settingsFile);
    if (this.config.executor === 'claude') return new ClaudeExecutor({ bin: this.config.claudeBin, policy, settingsFile });
    return new StubExecutor();
  }
}
