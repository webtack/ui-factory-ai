import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Manifest, VerificationResult } from './manifest.ts';
import type { ExecutorPolicy } from './policy.ts';

/** Where a run's checker digest came from: given by the caller or computed by the controller. */
export type DigestSource = 'supplied' | 'auto';

/** Final status of the isolation part of a run. */
export type IsolationStatus = 'verified' | 'isolation-violation' | 'digest-mismatch';

/** Evidence written to the run's evidence directory as `isolation-record.json`. */
export interface IsolationRecord {
  snapshotPath: string;
  sha: string;
  approvedDigest: string;
  /** Source of `approvedDigest`; an `auto` digest identifies the checker used but is not a human review. */
  approvedDigestSource: DigestSource;
  /** Manifest root hash when the snapshot was created / before the executor started. */
  rootHashBefore: string;
  /** Manifest root hash recomputed after the executor finished; `null` when the executor never ran. */
  rootHashAfter: string | null;
  policy: Pick<ExecutorPolicy, 'settings' | 'envAllowList'>;
  result: IsolationStatus;
  /** Files that differed after the executor phase (empty when verified). */
  differences: Pick<VerificationResult, 'modified' | 'added' | 'removed'>;
  /** Fixed statement of what this isolation is and is not. */
  limits: string[];
}

/** Limits that every record and `docs/isolation.md` state. */
export const ISOLATION_LIMITS: string[] = [
  'Separation between the executor and the checker under the same operating-system user is detection, not a sandbox.',
  'The manifest does not cover browser binaries, the Node runtime or the operating system.',
  'The executor CLI holds its own model credential, so "no secrets" is not absolute.',
];

/** Inputs of {@link buildRecord}. */
export interface RecordInput {
  snapshotPath: string;
  sha: string;
  approvedDigest: string;
  approvedDigestSource: DigestSource;
  before: Manifest;
  /** Result of the post-executor verification, or `null` if not performed. */
  after: VerificationResult | null;
  policy: ExecutorPolicy;
  /** Set when the pre-run digest comparison failed. */
  digestMismatch?: boolean;
}

/**
 * Builds the isolation record and decides its result.
 *
 * @example
 * const record = buildRecord({ snapshotPath, sha, approvedDigest, approvedDigestSource: 'auto', before, after, policy });
 */
export function buildRecord(input: RecordInput): IsolationRecord {
  const { after } = input;
  const result: IsolationStatus = input.digestMismatch
    ? 'digest-mismatch'
    : after && !after.ok
      ? 'isolation-violation'
      : 'verified';
  return {
    snapshotPath: input.snapshotPath,
    sha: input.sha,
    approvedDigest: input.approvedDigest,
    approvedDigestSource: input.approvedDigestSource,
    rootHashBefore: input.before.rootHash,
    rootHashAfter: after ? after.rootHash : null,
    policy: { settings: input.policy.settings, envAllowList: input.policy.envAllowList },
    result,
    differences: {
      modified: after?.modified ?? [],
      added: after?.added ?? [],
      removed: after?.removed ?? [],
    },
    limits: ISOLATION_LIMITS,
  };
}

/** Writes the record into `evidenceDir` and returns its path. */
export function writeRecord(evidenceDir: string, record: IsolationRecord): string {
  mkdirSync(evidenceDir, { recursive: true });
  const path = join(evidenceDir, 'isolation-record.json');
  writeFileSync(path, JSON.stringify(record, null, 2) + '\n');
  return path;
}
