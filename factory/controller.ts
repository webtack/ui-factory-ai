import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Card, hashCard, parseCard, renderTask } from './core/card.ts';
import { approveCard, editCard, submitForApproval } from './core/approval.ts';
import { appendEdit } from './core/edits.ts';
import { renderFeedback, runSnapshotChecker, type CheckerRunner } from './core/checker.ts';
import { attachGit, commitAttempt, componentChanged, detachGit, diffBetween, fullDiffBetween, dirtyFiles, exportComponent, headSha, initWorkspaceRepo, type Workspace } from './core/git.ts';
import { capturePreview } from './core/preview.ts';
import { ProcessTracker } from './core/process.ts';
import { applyVersion, DEFECT_REF, defectFiles, resolveDefect, type SeededDefect } from './core/defect.ts';
import { assertSupportedComponent, componentFolder, ComponentError, type ComponentInfo, listComponentsAtHead, listComponentsInDir } from './core/registry.ts';
import { afterRejection } from './core/states.ts';
import { type AttemptRecord, type RunRecord, RunStore } from './core/store.ts';
import type { FactoryConfig } from './config.ts';
import type { Executor, ExecutorSetup, RequestedEdit } from './executors/types.ts';
import { ClaudeExecutor } from './executors/claude.ts';
import { StubExecutor } from './executors/stub.ts';
import { runGuarded } from './isolation/guard.ts';
import type { DigestSource } from './isolation/record.ts';
import { assertApprovedDigest, DigestMismatchError, verifyManifest } from './isolation/manifest.ts';
import { generatePolicy, type ExecutorPolicy } from './isolation/policy.ts';
import { claudeExecutorEnv } from './isolation/token.ts';
import { createSnapshot, createWorkspace, readStoredManifest, snapshotRoot } from './isolation/snapshot.ts';

/** Pieces that tests replace. */
export interface ControllerDeps {
  /** Chooses the executor for a run; defaults to the one named in the configuration. */
  executorFor?: (policy: ExecutorPolicy, settingsFile: string) => Executor;
  /** Describes the executor; defaults to the one named in the configuration. Set it with `executorFor`. */
  executorSetup?: ExecutorSetup;
  /** Runs the checker; defaults to the pinned snapshot checker. */
  checker?: CheckerRunner;
}

/** Thrown when a card has an instruction and the configured executor cannot follow one. */
export class InstructionError extends Error {
  constructor(executor: string) {
    super(`The "${executor}" executor cannot follow an instruction. Start the factory with --executor claude, or remove the instruction.`);
    this.name = 'InstructionError';
  }
}

/** Input of {@link FactoryController.createRun}. */
export interface CreateRunInput {
  /** Registry key of the component to build (default `button`); it must be supported by the checker. */
  component?: string;
  /**
   * Free text for the executor, at most 2000 characters; blank means none. It is part of the card a human
   * approves and no automated check verifies it.
   */
  instruction?: string;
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
 * const run = await controller.createRun({ component: 'button', instruction: 'Label it Pay' }); // digest computed from HEAD (source 'auto')
 * controller.submit(run.id);
 * controller.approve(run.id, run.cardHash);
 * await controller.start(run.id);
 */
export class FactoryController {
  readonly store: RunStore;
  private readonly config: FactoryConfig;
  private readonly deps: ControllerDeps;
  private active: { id: string; processes: ProcessTracker } | null = null;
  /** The version seeded defect mode injects, resolved at start-up; `null` outside that mode. */
  private readonly defect: SeededDefect | null = null;

  /**
   * @throws {Error} in seeded defect mode, when `demo/defect` is missing, changes a protected file or changes nothing.
   */
  constructor(config: FactoryConfig, deps: ControllerDeps = {}) {
    this.config = config;
    this.deps = deps;
    this.store = new RunStore(config.runsDir);
    if (config.seedDefect) {
      this.defect = resolveDefect(config.repoRoot, DEFECT_REF);
      // Checked now as well as at start, so that an unusable branch is refused before any run exists.
      defectFiles(config.repoRoot, headSha(config.repoRoot), this.defect.sha);
    }
  }

  /**
   * The configured executor and whether it can follow an instruction: `claude` can, `stub` cannot. In seeded
   * defect mode it also names the injected version.
   *
   * @example
   * new FactoryController(loadConfig({})).executorSetup; // { name: 'stub', followsInstructions: false }
   */
  get executorSetup(): ExecutorSetup {
    const setup = this.deps.executorSetup ?? { name: this.config.executor, followsInstructions: this.config.executor === 'claude' };
    return this.defect ? { ...setup, seededDefect: this.defect } : setup;
  }

  /** @throws {InstructionError} when the card has an instruction the executor cannot follow. */
  private assertCanFollow(card: Card): void {
    const { name, followsInstructions } = this.executorSetup;
    if (card.instruction && !followsInstructions) throw new InstructionError(name);
  }

  /** Id of the run in progress, if any. */
  get activeRunId(): string | null {
    return this.active?.id ?? null;
  }

  /**
   * Creates a run in `draft` whose card is the component with the given instruction. No language model is
   * involved: the card is built from the input alone.
   *
   * Without `checkerDigest` the working tree must be clean; the snapshot of `HEAD` is created (or reused)
   * and its manifest root hash becomes the run's digest with source `auto`.
   *
   * The component must be supported by the checker at `HEAD`, and an instruction needs an executor that can
   * follow it; no run is created otherwise.
   *
   * @throws {ComponentError} when the component is not supported.
   * @throws {InstructionError} when there is an instruction and the executor cannot follow it.
   * @throws {Error} when the instruction is too long, or when no digest is supplied and the tree is dirty or the snapshot cannot be created.
   * @example
   * await controller.createRun({ component: 'button', instruction: 'Label it Pay' }); // digest source: auto
   * await controller.createRun({ checkerDigest: 'abc…' });                             // digest source: supplied
   */
  async createRun(input: CreateRunInput = {}): Promise<RunRecord> {
    // Validate the component first: it is cheap and needs neither a snapshot nor a clean tree.
    const requested = assertSupportedComponent(input.component ?? 'button', this.listComponents());
    const card: Card = parseCard({ component: requested.id, instruction: input.instruction });
    this.assertCanFollow(card);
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
    return this.store.create({
      card,
      limits: { maxFixAttempts: this.config.maxFixAttempts, budgetUsd: this.config.budgetUsd, timeLimitSeconds: this.config.timeLimitSeconds },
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
   * @throws {InstructionError} when the card has an instruction the executor cannot follow; the run is left unchanged.
   */
  edit(id: string, card: Card): RunRecord {
    const parsed = parseCard(card);
    assertSupportedComponent(parsed.component, this.listComponents());
    this.assertCanFollow(parsed);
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

  /**
   * Per-attempt budget: the run budget split evenly over the maximum number of attempts. It is `0` with
   * the `stub` executor, which spends nothing.
   */
  attemptBudget(): number {
    return Number((this.config.budgetUsd / (1 + this.config.maxFixAttempts)).toFixed(4));
  }

  /**
   * Starts an approved run and resolves when it reaches a final or waiting status.
   *
   * The whole execution is bounded by `timeLimitSeconds`: on expiry the running processes are ended, no
   * later stage starts and the run ends as `handed-to-human` with the limit in its `note`.
   *
   * Refuses (the run stays `approved`) when another run is active, the card no longer matches its approved
   * hash (for example a run approved while cards still had params), the card has an instruction the executor
   * cannot follow, the tree is dirty, the checker
   * snapshot does not match the approved digest, or the pinned snapshot does not support the card's component.
   *
   * @throws {Error} on refusal; no executor is started.
   */
  async start(id: string): Promise<RunRecord> {
    const run = this.store.read(id);
    if (run.status !== 'approved') throw new Error(`Run ${id} is "${run.status}", not "approved"; it cannot start.`);
    if (this.config.executor === 'claude' && !(this.config.budgetUsd > 0)) throw new Error('Refused: no budget limit is configured.');
    if (this.active) throw new Error(`Run ${this.active.id} is already in progress; one run at a time.`);
    const refuse = (message: string): never => {
      this.store.log(id, 'start-refused', { reason: message });
      throw new Error(message);
    };
    if (run.approval?.cardHash !== hashCard(run.card)) refuse('Refused: the card does not match its approved version. Create and approve a new run.');
    try {
      this.assertCanFollow(run.card);
    } catch (error) {
      refuse(`Refused: ${(error as Error).message}`);
    }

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
    } catch (error) {
      return refuse(`Refused: ${(error as Error).message} (checker snapshot ${baseSha.slice(0, 12)})`);
    }

    // The files are chosen against the commit this run starts from.
    let seed: string[] | null = null;
    if (this.defect) {
      try {
        seed = defectFiles(repo, baseSha, this.defect.sha);
      } catch (error) {
        return refuse(`Refused: ${(error as Error).message}`);
      }
    }

    const processes = new ProcessTracker();
    const clock = { expired: false };
    let timer: NodeJS.Timeout | undefined;
    this.active = { id, processes };
    const runDir = this.store.dir(id);
    // Everything of the run's repository lives here and is deleted afterwards; the project's `.git` is not touched.
    const tempDir = realpathSync(mkdtempSync(join(tmpdir(), 'factory-ws-')));
    const workspace: Workspace = { dir: join(tempDir, 'workspace'), gitDir: join(tempDir, 'repo.git') };
    try {
      // One timer for the whole run. It uses the same means as a human stop, which wins if it came first.
      timer = setTimeout(() => {
        if (processes.isStopped) return;
        clock.expired = true;
        this.store.log(id, 'time-limit-reached', { timeLimitSeconds: this.config.timeLimitSeconds });
        processes.stopAll();
      }, this.config.timeLimitSeconds * 1000);
      const started = this.store.read(id);
      started.baseSha = baseSha;
      if (this.defect) started.seededDefect = this.defect;
      // The limit that is enforced now, which may differ from the one configured when the run was created.
      started.limits.timeLimitSeconds = this.config.timeLimitSeconds;
      this.store.save(started);
      this.store.log(id, 'run-started', { baseSha, checkerManifestHash: manifest.rootHash });
      const folder = componentFolder(component);
      const paths = ['package.json', 'tsconfig.json', 'vite.config.ts', 'demo', folder];
      createWorkspace({ repoRoot: repo, sha: baseSha, workspaceDir: workspace.dir, paths });
      const baselineSha = initWorkspaceRepo(workspace, repo);
      await this.attempts({ id, runDir, workspace, folder, baselineSha, snapshotDir, manifestHash: manifest.rootHash, manifest, baseSha, processes, clock, component, seed });
    } finally {
      clearTimeout(timer);
      this.active = null;
      rmSync(tempDir, { recursive: true, force: true });
    }
    return this.store.read(id);
  }

  /**
   * The attempt loop: initial attempt plus fix attempts, bounded by `maxFixAttempts`. When the card has an
   * instruction and nothing but the component's `README.md` differs from the baseline, the run goes to a human at
   * once: passing checks on an unchanged component would say nothing about the instruction. A passed run stores
   * the component folder of the verified commit in `component/` of the run directory.
   */
  private async attempts(ctx: {
    id: string;
    runDir: string;
    workspace: Workspace;
    /** Component folder, for example `src/button`. */
    folder: string;
    /** Baseline commit of the run's repository. */
    baselineSha: string;
    snapshotDir: string;
    manifestHash: string;
    manifest: import('./isolation/manifest.ts').Manifest;
    baseSha: string;
    processes: ProcessTracker;
    /** `expired` is set when the run's time limit ended the processes. */
    clock: { readonly expired: boolean };
    component: ComponentInfo;
    /** Files of the seeded defect, or `null` outside seeded defect mode. */
    seed: string[] | null;
  }): Promise<void> {
    const { id, runDir, workspace, folder, processes, clock } = ctx;
    /** Ends a run whose processes were stopped: by the time limit, otherwise by a human. */
    const halt = (): void => {
      if (!clock.expired) return void this.store.apply(id, 'stop');
      const reason = `The time limit of ${this.config.timeLimitSeconds} seconds expired before the run finished.`;
      const ended = this.store.read(id);
      ended.note = reason;
      this.store.save(ended);
      this.store.apply(id, 'time-limit', { reason });
    };
    const workspaceDir = workspace.dir;
    const { card } = this.store.read(id);
    const task = renderTask(card, ctx.component);
    let feedback: string | null = null;
    let previousSha = ctx.baselineSha;
    let counted = 0;

    for (let number = 1; ; number++) {
      if (processes.isStopped) return halt();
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
        setEnv: this.executorSetup.name === 'claude' ? claudeExecutorEnv(process.env) : undefined,
      });
      const executor = this.executorFor(policy, join(dir, 'settings.json'), ctx.seed);
      let edits = 0;
      let spawnError: string | null = null;
      let checkerExit: number | null = null;
      let reportSha: string | null = null;
      let reportInvalid: string | null = null;
      let reportForFeedback = null as import('./core/checker.ts').CheckerReport | null;
      let unchanged = false;

      const outcome = await runGuarded({
        repoRoot: this.config.repoRoot, sha: ctx.baseSha, snapshotDir: ctx.snapshotDir, manifest: ctx.manifest,
        approvedDigest: this.store.read(id).checkerDigest, approvedDigestSource: this.store.read(id).checkerDigestSource ?? 'supplied', policy, evidenceDir: dir,
        executor: async () => {
          // The executor sees no repository.
          detachGit(workspace);
          this.store.log(id, 'executor-started', { attempt: number, executor: executor.name });
          const result = await executor.run({
            attempt: number, workspaceDir, task, taskFile, feedback, feedbackFile,
            logFile: join(dir, 'executor.log'), processes, budgetUsd: this.attemptBudget(),
            onActivity: ({ action, path, requested }) => {
              // The content goes to its own file; the event only names the record.
              const edit = requested && path !== null ? ++edits : undefined;
              if (edit) appendEdit(dir, edit, path as string, requested as RequestedEdit);
              this.store.log(id, 'executor-activity', { attempt: number, action, path, ...(edit ? { edit } : {}) });
            },
          });
          attempt.executorExitCode = result.exitCode;
          attempt.usage = result.usage;
          // Saved at once, so the cost is visible while the checker still runs.
          saveAttempt();
          spawnError = result.spawnError;
          this.store.log(id, 'executor-finished', { attempt: number, exitCode: result.exitCode, spawnError: result.spawnError });
        },
        checker: async () => {
          if (processes.isStopped || spawnError) return;
          attempt.sha = commitAttempt(workspace, folder, number, id);
          writeFileSync(join(dir, 'sha.txt'), attempt.sha + '\n');
          writeFileSync(join(dir, 'diff.patch'), diffBetween(workspace, previousSha, attempt.sha));
          // The run's repository is deleted when the run ends, so the whole changed files are kept now.
          writeFileSync(join(dir, 'full.patch'), fullDiffBetween(workspace, previousSha, attempt.sha));
          saveAttempt();
          // Runs after the isolation verification, so a violation is reported even when nothing changed.
          unchanged = Boolean(card.instruction) && !componentChanged(workspace, folder, ctx.baselineSha, attempt.sha);
          if (unchanged) return;
          this.store.apply(id, 'executor-done', { attempt: number, sha: attempt.sha });
          const reportDir = join(dir, 'report');
          // Latest result logged per check, so that the report can correct what was streamed.
          const logged = new Map<string, string>();
          const logResult = (check: string, status: string, reason: string | null): void => {
            const result = JSON.stringify([status, reason]);
            if (logged.get(check) === result) return;
            logged.set(check, result);
            this.store.log(id, 'check-result', { attempt: number, check, status, reason });
          };
          const run = await (this.deps.checker ?? runSnapshotChecker)({
            snapshotDir: ctx.snapshotDir, component: this.store.read(id).card.component, workspaceDir, reportDir, logFile: join(dir, 'checker.log'), processes,
            onProgress: ({ id: check, status, reason }) => {
              // A stopped checker has no results: what its dying browser says is not one.
              if (processes.isStopped) return;
              if (status === 'running') this.store.log(id, 'check-started', { attempt: number, check });
              else logResult(check, status, reason);
            },
          });
          if (run.stopped) return;
          checkerExit = run.exitCode;
          attempt.checkerCommand = run.command;
          attempt.checkerExitCode = run.exitCode;
          reportSha = run.report?.commit.sha ?? null;
          // The report wins: a result that was not streamed, or differs from what was, is logged now.
          for (const check of run.report?.checks ?? []) logResult(check.id, check.status, check.reason);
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

      // An isolation violation is reported even when the time limit expired during the same attempt.
      if (processes.isStopped && !(clock.expired && !outcome.checkerRan)) {
        finish('stopped');
        return halt();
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
      if (unchanged) {
        finish(null);
        const reason = `The executor changed nothing in the component (exit code ${attempt.executorExitCode ?? 'none'}), so the instruction was not carried out and no check was run.`;
        const ended = this.store.read(id);
        ended.note = reason;
        this.store.save(ended);
        return void this.store.apply(id, 'no-changes', { attempt: number, reason });
      }
      if (reportInvalid) {
        attempt.invalid = true;
        finish('invalid');
        this.store.log(id, 'attempt-invalid', { attempt: number, reason: reportInvalid });
      } else if (checkerExit === 0) {
        finish('passed');
        // Written before the status changes, so that a passed run always has its result.
        attachGit(workspace);
        exportComponent(workspace, attempt.sha as string, folder, join(runDir, 'component'));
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

  private executorFor(policy: ExecutorPolicy, settingsFile: string, seed: string[] | null): Executor {
    if (this.deps.executorFor) return this.deps.executorFor(policy, settingsFile);
    const { defect } = this;
    // The same defective files in every attempt, so that no attempt can pass.
    if (defect && seed) return new StubExecutor(({ workspaceDir }) => applyVersion(this.config.repoRoot, defect.sha, seed, workspaceDir));
    if (this.config.executor === 'claude') return new ClaudeExecutor({ bin: this.config.claudeBin, policy, settingsFile });
    return new StubExecutor();
  }
}
