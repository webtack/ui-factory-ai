import { useState, type ReactNode } from 'react';
import type { Client, Run, RunEvent } from './api.ts';
import { EvidenceViewer, type LoadEvidence } from './EvidenceViewer.tsx';
import { useComponents } from './OrderScreen.tsx';
import { buildProgress, type Change, type Progress, type ProgressColumn } from './progress.ts';
import { CHECK_LABEL } from './wording.ts';

/**
 * The progress table of a run from its record, events and the component's check list. When the list cannot
 * be read, the rows come from the events alone.
 *
 * @example
 * const progress = useProgress(client, run, events);
 */
export function useProgress(client: Client, run: Run, events: RunEvent[]): Progress {
  const { components } = useComponents(client);
  const checkIds = components?.find((c) => c.id === run.card.component)?.checks?.map((c) => c.id) ?? [];
  return buildProgress({ attempts: run.attempts, events, checkIds, status: run.status });
}

/** Class of a `Change` value: green only for a repair, red for anything still or newly failing. */
const CHANGE_CLASS: Record<Change, string> = { fixed: 'st-passed', broken: 'st-failed', 'still failing': 'st-failed', '=': '', '-': '' };

const VERDICT_CLASS: Record<string, string> = { passed: 'st-passed', failed: 'st-failed', invalid: 'st-failed', error: 'st-not-run', stopped: 'st-not-run' };

/** Props of {@link ProgressTable}. */
export interface ProgressTableProps {
  progress: Progress;
  load: LoadEvidence;
}

/**
 * A row for the executor, a row for every check and a column for every attempt, then the verdict, duration,
 * code diff and evidence of each attempt. Below it: the opened file, then the reasons of the checks that
 * failed or did not run.
 *
 * @example
 * <ProgressTable progress={progress} load={(attempt, file) => client.getEvidence(run.id, attempt, file)} />
 */
export function ProgressTable({ progress, load }: ProgressTableProps) {
  const [open, setOpen] = useState<{ attempt: number; file: string } | null>(null);
  const { columns, rows, hasChange, reasons } = progress;
  if (columns.length === 0) return <p>No attempt has started yet.</p>;

  const row = (name: string, cell: (column: ProgressColumn, index: number) => ReactNode, change?: ReactNode, key = name) => (
    <tr key={key}>
      <th scope="row">{name}</th>
      {columns.map((c, i) => <td key={c.number}>{cell(c, i)}</td>)}
      {hasChange && <td>{change}</td>}
    </tr>
  );
  const opener = (attempt: number, file: string, label: string) => (
    <button
      key={file}
      type="button"
      className="link"
      aria-label={`${label} of attempt ${attempt}`}
      aria-expanded={open?.attempt === attempt && open.file === file}
      onClick={() => setOpen({ attempt, file })}
    >
      {label}
    </button>
  );

  return (
    <>
      <div className="table-scroll">
        <table className="progress">
          <thead>
            <tr>
              <th scope="col">Step</th>
              {columns.map((c) => <th scope="col" key={c.number}>Attempt {c.number}</th>)}
              {hasChange && <th scope="col">Change</th>}
            </tr>
          </thead>
          <tbody>
            {row('Executor', (c) => c.executor)}
            {rows.map((r) => row(
              r.id,
              (_, i) => {
                const cell = r.cells[i];
                if (cell === '-') return '-';
                return <span className={`pill st-${cell}`}>{cell === 'checking' ? 'checking' : CHECK_LABEL[cell]}</span>;
              },
              r.change && <span className={CHANGE_CLASS[r.change]}>{r.change}</span>,
              `check-${r.id}`,
            ))}
            {row('Verdict', (c) => (c.verdict === '-' ? '-' : <span className={`pill ${VERDICT_CLASS[c.verdict] ?? ''}`}>{c.verdict}</span>))}
            {row('Duration', (c) => c.duration)}
            {row('Code diff', (c) => (c.hasDiff ? opener(c.number, 'diff.patch', 'Show diff') : '-'))}
            {row('Evidence', (c) => (c.files.length ? <span className="files">{c.files.map((f) => opener(c.number, f, f))}</span> : '-'))}
          </tbody>
        </table>
      </div>
      {open && <EvidenceViewer key={`${open.attempt}/${open.file}`} attempt={open.attempt} file={open.file} load={load} onClose={() => setOpen(null)} />}
      {reasons.length > 0 && (
        <>
          <h4 id="reasons-h">Reasons</h4>
          <ul aria-labelledby="reasons-h" className="reasons">
            {reasons.map((r) => <li key={`${r.attempt}/${r.check}`}><code>{r.check}</code>, attempt {r.attempt}: {r.reason}</li>)}
          </ul>
        </>
      )}
    </>
  );
}
