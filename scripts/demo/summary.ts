import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RunRecord } from '../../factory/core/store.ts';
import type { DemoReport } from './checks.ts';

/** File name of the demo summary inside the run directory. */
export const SUMMARY_FILE = 'demo.md';

/** Describes one attempt of the demo for the summary. */
export interface SummaryAttempt {
  /** Human title, for example `Defective version`. */
  title: string;
  /** Attempt number in the run. */
  number: number;
  /** SHA of the source version (`demo/defect` or the base commit) whose files the attempt contains. */
  sourceSha: string;
  /** Name of the source (`demo/defect` or `HEAD`). */
  sourceName: string;
}

/**
 * Writes `demo.md` into the run directory and returns its path. The text does not name the run: the run id in the
 * checker commands is written as `<run-id>`, because the run directory is local and git-ignored.
 *
 * The summary states that the defect was seeded and gives, for every attempt, the source SHA, the verified SHA,
 * the exact checker command, the exit code, the verdict, the failed and not-run checks and the checker manifest
 * hash. It adds no copies: the reports and isolation records stay in `attempts/<n>/` next to it.
 *
 * @param runDir the run's directory (`runs/<run-id>`).
 * @param reports parsed `report.json` per attempt number.
 * @throws {Error} when a described attempt is not in the run.
 * @example
 * writeDemoSummary({ run, runDir, attempts, reports, demoCommand: 'npm run demo', seededDefectNote });
 */
export function writeDemoSummary(input: {
  run: RunRecord;
  runDir: string;
  attempts: SummaryAttempt[];
  reports: Record<number, DemoReport | null>;
  demoCommand: string;
  seededDefectNote: string;
}): string {
  const { run, runDir, reports } = input;
  const ids = (number: number, status: string): string => {
    const found = (reports[number]?.checks ?? []).filter((c) => c.status === status).map((c) => `\`${c.id}\``);
    return found.length ? found.join(', ') : 'none';
  };

  const sections = input.attempts.flatMap((a) => {
    const record = run.attempts.find((r) => r.number === a.number);
    if (!record) throw new Error(`Attempt ${a.number} is not in run ${run.id}.`);
    const dir = `attempts/${a.number}`;
    return [
      `## Attempt ${a.number}: ${a.title}`,
      '',
      `- Source: \`${a.sourceName}\` @ \`${a.sourceSha}\``,
      `- Verified commit: \`${record.sha}\``,
      `- Checker command: \`${record.checkerCommand?.replaceAll(run.id, '<run-id>') ?? 'checker did not run'}\``,
      `- Checker exit code: ${record.checkerExitCode}`,
      `- Verdict: ${record.verdict}`,
      `- Failed checks: ${ids(a.number, 'failed')}`,
      `- Checks not run: ${ids(a.number, 'not-run')}`,
      `- Checker manifest hash: \`${record.checkerManifestHash ?? 'not recorded'}\``,
      `- Records: \`${dir}/report/report.md\`, \`${dir}/report/report.json\`, \`${dir}/isolation-record.json\`, \`${dir}/checker.log\`, \`${dir}/diff.patch\``,
      '',
    ];
  });

  const lines = [
    '# Seeded defect demo',
    '',
    `> **Seeded defect.** ${input.seededDefectNote}`,
    '',
    `Final status \`${run.status}\`. The demo never accepts a run: a human decides.`,
    `Command: \`${input.demoCommand}\``,
    '',
    ...sections,
    'The automated checks do not prove full accessibility, and the checker does not compare screenshots.',
    '',
  ];
  const path = join(runDir, SUMMARY_FILE);
  writeFileSync(path, lines.join('\n'));
  return path;
}
