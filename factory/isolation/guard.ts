import { assertApprovedDigest, DigestMismatchError, verifyManifest, type Manifest } from './manifest.ts';
import type { ExecutorPolicy } from './policy.ts';
import { buildRecord, writeRecord, type DigestSource, type IsolationRecord } from './record.ts';

/** Inputs of {@link runGuarded}. */
export interface GuardInput {
  repoRoot: string;
  sha: string;
  snapshotDir: string;
  /** Manifest stored when the snapshot was created. */
  manifest: Manifest;
  /** Root hash a human approved for this checker. */
  approvedDigest: string;
  /** Whether the digest was supplied by a caller or computed by the controller. */
  approvedDigestSource: DigestSource;
  policy: ExecutorPolicy;
  evidenceDir: string;
  /** The executor phase. It may do anything its own permissions allow. */
  executor: () => Promise<void> | void;
  /** The checker phase; called only when isolation was verified after the executor. */
  checker: () => Promise<void> | void;
}

/** Outcome of a guarded run. `checkerRan` is true only for `verified`. */
export interface GuardOutcome {
  status: IsolationRecord['result'];
  checkerRan: boolean;
  record: IsolationRecord;
  recordPath: string;
}

/**
 * Runs executor and checker phases around the integrity checks:
 * digest comparison and manifest verification before the executor, manifest verification after it.
 * The checker runs only if everything verified; the isolation record is written in every case.
 *
 * @example
 * const outcome = await runGuarded({ ...ctx, executor: runClaude, checker: runChecker });
 * if (outcome.status === 'isolation-violation') console.error(outcome.record.differences);
 */
export async function runGuarded(input: GuardInput): Promise<GuardOutcome> {
  const manifestInput = { snapshotDir: input.snapshotDir, repoRoot: input.repoRoot };
  const base = {
    snapshotPath: input.snapshotDir,
    sha: input.sha,
    approvedDigest: input.approvedDigest,
    approvedDigestSource: input.approvedDigestSource,
    before: input.manifest,
    policy: input.policy,
  };
  const finish = (record: IsolationRecord, checkerRan: boolean): GuardOutcome => ({
    status: record.result,
    checkerRan,
    record,
    recordPath: writeRecord(input.evidenceDir, record),
  });

  // Before the executor: the stored manifest must still match the files and the approved digest.
  const pre = verifyManifest(input.manifest, manifestInput);
  try {
    assertApprovedDigest(pre.rootHash, input.approvedDigest);
  } catch (error) {
    if (!(error instanceof DigestMismatchError)) throw error;
    return finish(buildRecord({ ...base, after: null, digestMismatch: true }), false);
  }
  if (!pre.ok) return finish(buildRecord({ ...base, after: pre }), false);

  await input.executor();

  const after = verifyManifest(input.manifest, manifestInput);
  const record = buildRecord({ ...base, after });
  if (record.result !== 'verified') return finish(record, false);
  await input.checker();
  return finish(record, true);
}
