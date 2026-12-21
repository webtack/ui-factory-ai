import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RunRecord } from '../../factory/core/store.ts';

/** Describes one attempt of the demo for the evidence index. */
export interface EvidenceAttempt {
  /** Folder name inside the bundle, for example `defective`. */
  label: string;
  /** Human title, for example `Defective version`. */
  title: string;
  /** Attempt number in the run. */
  number: number;
  /** SHA of the commit the controller made and the checker verified. */
  attemptSha: string;
  /** SHA of the source version (`demo/defect` or the base commit) whose files the attempt contains. */
  sourceSha: string;
  /** Name of the source (`demo/defect` or `main`). */
  sourceName: string;
}

/** Files of an attempt directory that go into the bundle (the preview build is left out). */
const ATTEMPT_FILES = ['sha.txt', 'diff.patch', 'task.md', 'feedback.md', 'executor.log', 'checker.log', 'isolation-record.json', 'report'];

/** Reads the status of one check from an attempt's report. */
function checkStatuses(runDir: string, number: number): { id: string; status: string; reason: string | null }[] {
  const file = join(runDir, 'attempts', String(number), 'report', 'report.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).checks ?? []) : [];
}

/**
 * Copies the evidence of a finished demo run into `evidenceDir` and writes `INDEX.md` and `index.json`.
 *
 * The bundle keeps, for every attempt: the SHAs, the exact checker command, the report files, the isolation
 * record and the checker manifest hash. `INDEX.md` maps each SHA to its verdict and states that the defect
 * was seeded by hand. An existing bundle in `evidenceDir` is replaced.
 *
 * @param runDir the run's directory (`runs/<run-id>`).
 * @param seededDefectNote text stating which defect was injected and how.
 * @example
 * exportEvidence({ run, runDir, evidenceDir: 'evidence', attempts, demoCommand: 'npm run demo', seededDefectNote });
 */
export function exportEvidence(input: {
  run: RunRecord;
  runDir: string;
  evidenceDir: string;
  attempts: EvidenceAttempt[];
  demoCommand: string;
  seededDefectNote: string;
}): void {
  const { run, runDir, evidenceDir, attempts } = input;
  rmSync(evidenceDir, { recursive: true, force: true });
  mkdirSync(evidenceDir, { recursive: true });
  for (const name of ['run.json', 'events.jsonl', 'card.json', 'approval.json']) {
    if (existsSync(join(runDir, name))) cpSync(join(runDir, name), join(evidenceDir, name));
  }

  const rows: string[] = [];
  const entries = attempts.map((a) => {
    const record = run.attempts.find((r) => r.number === a.number);
    if (!record) throw new Error(`Attempt ${a.number} is not in run ${run.id}.`);
    const from = join(runDir, 'attempts', String(a.number));
    const to = join(evidenceDir, a.label);
    mkdirSync(to, { recursive: true });
    for (const name of ATTEMPT_FILES) if (existsSync(join(from, name))) cpSync(join(from, name), join(to, name), { recursive: true });
    writeFileSync(join(to, 'command.txt'), `${record.checkerCommand ?? 'checker did not run'}\n`);
    writeFileSync(join(to, 'manifest-hash.txt'), `${record.checkerManifestHash ?? ''}\n`);

    const checks = checkStatuses(runDir, a.number);
    const failed = checks.filter((c) => c.status === 'failed').map((c) => c.id);
    const notRun = checks.filter((c) => c.status === 'not-run').map((c) => c.id);
    rows.push(`| ${a.title} | \`${a.sourceName}\` @ \`${a.sourceSha.slice(0, 12)}\` | \`${a.attemptSha.slice(0, 12)}\` | ${record.checkerExitCode} | ${record.verdict} | ${failed.length ? failed.map((id) => `\`${id}\``).join(', ') : 'none'} |`);
    return {
      ...a, checkerCommand: record.checkerCommand, checkerExitCode: record.checkerExitCode, verdict: record.verdict,
      checkerManifestHash: record.checkerManifestHash, failedChecks: failed, notRunChecks: notRun,
    };
  });

  writeFileSync(join(evidenceDir, 'index.json'), JSON.stringify({ runId: run.id, runStatus: run.status, baseSha: run.baseSha, demoCommand: input.demoCommand, attempts: entries }, null, 2) + '\n');

  const lines = [
    '# Evidence: seeded defect demo',
    '',
    `> **Seeded defect.** ${input.seededDefectNote}`,
    '',
    `Run \`${run.id}\`, final status \`${run.status}\` (checks passed; **not accepted**, a human decides).`,
    `Command: \`${input.demoCommand}\``,
    '',
    '## SHA to verdict',
    '',
    '| Version | Source | Verified commit | Checker exit | Verdict | Failed checks |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    `Checker manifest hash (identical for every attempt): \`${run.attempts[0]?.checkerManifestHash ?? 'unknown'}\``,
    '',
    '## Contents',
    '',
    ...attempts.map((a) => `- \`${a.label}/\`: ${a.title} (attempt ${a.number}): \`sha.txt\`, \`command.txt\`, \`manifest-hash.txt\`, \`isolation-record.json\`, \`report/report.md\`, \`report/report.json\`, \`checker.log\`, \`diff.patch\`.`),
    '- `run.json`, `events.jsonl`, `card.json`, `approval.json`: the controller record of the whole run.',
    '- `index.json`: this index in machine-readable form.',
    '',
    'The automated checks do not prove full accessibility; `visual-reference` is `not-run` because no reference image was provided.',
    '',
  ];
  writeFileSync(join(evidenceDir, 'INDEX.md'), lines.join('\n'));
}
