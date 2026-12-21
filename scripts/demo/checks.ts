import type { AttemptRecord, RunRecord } from '../../factory/core/store.ts';

/** The parts of an attempt's checker report the demo reads. */
export interface DemoReport {
  verdict: string;
  checks: { id: string; status: string; reason: string | null }[];
}

/**
 * Fails when the attempts of a run did not use the same checker snapshot.
 * Equal manifest hashes are what shows that the defective and the corrected version
 * were judged by the identical, unchanged checker.
 *
 * @throws {Error} when an attempt has no recorded hash or the hashes differ.
 * @example
 * assertSameCheckerHash(run.attempts); // returns the shared hash
 */
export function assertSameCheckerHash(attempts: Pick<AttemptRecord, 'number' | 'checkerManifestHash'>[]): string {
  if (attempts.length < 2) throw new Error(`Expected at least 2 attempts to compare checker hashes, got ${attempts.length}.`);
  const missing = attempts.filter((a) => !a.checkerManifestHash);
  if (missing.length) throw new Error(`Attempt ${missing.map((a) => a.number).join(', ')} has no checker manifest hash recorded.`);
  const hashes = new Set(attempts.map((a) => a.checkerManifestHash));
  if (hashes.size !== 1) {
    throw new Error(`The attempts used different checker snapshots: ${attempts.map((a) => `#${a.number}=${a.checkerManifestHash}`).join(', ')}.`);
  }
  return attempts[0].checkerManifestHash as string;
}

/**
 * Compares a finished demo run with what the `controlled-defect-demo` spec requires and returns the
 * problems found (an empty list means the demo behaved as specified).
 *
 * - attempt 1 (defective): checker exit 1, verdict `failed`, `focus-reachable` failed;
 * - attempt 2 (corrected): checker exit 0, verdict `passed`, every executed check passed, `visual-reference` not run;
 * - the run ends as `passed-awaiting-human`, and both attempts used the same checker hash.
 *
 * @param reports parsed `report.json` per attempt number.
 * @example
 * const problems = verifyDemoOutcome(run, { 1: report1, 2: report2 });
 */
export function verifyDemoOutcome(run: RunRecord, reports: Record<number, DemoReport | null>): string[] {
  const problems: string[] = [];
  const [first, second] = [...run.attempts].sort((a, b) => a.number - b.number);
  if (!first || !second) return [`Expected 2 attempts, found ${run.attempts.length} (status ${run.status}).`];

  if (first.checkerExitCode !== 1 || first.verdict !== 'failed') {
    problems.push(`Attempt 1 should be rejected by the checker (exit 1), got exit ${first.checkerExitCode} and verdict ${first.verdict}.`);
  }
  const focus = reports[1]?.checks.find((c) => c.id === 'focus-reachable');
  if (focus?.status !== 'failed') problems.push(`Attempt 1: focus-reachable should be "failed", got "${focus?.status ?? 'missing'}".`);

  if (second.checkerExitCode !== 0 || second.verdict !== 'passed') {
    problems.push(`Attempt 2 should pass the checker (exit 0), got exit ${second.checkerExitCode} and verdict ${second.verdict}.`);
  }
  const executed = (reports[2]?.checks ?? []).filter((c) => c.status !== 'not-run');
  const bad = executed.filter((c) => c.status !== 'passed');
  if (!reports[2]) problems.push('Attempt 2 has no report.');
  if (bad.length) problems.push(`Attempt 2: checks not passed: ${bad.map((c) => `${c.id}=${c.status}`).join(', ')}.`);
  const visual = reports[2]?.checks.find((c) => c.id === 'visual-reference');
  if (visual && visual.status !== 'not-run') problems.push(`Attempt 2: visual-reference should be "not-run", got "${visual.status}".`);

  if (run.status !== 'passed-awaiting-human') problems.push(`The run should end as passed-awaiting-human, got ${run.status}.`);
  try {
    assertSameCheckerHash(run.attempts);
  } catch (error) {
    problems.push((error as Error).message);
  }
  return problems;
}
