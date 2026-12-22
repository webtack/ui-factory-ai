import { lazy, Suspense, useState } from 'react';
import type { Client, Run, RunEvent } from './api.ts';
import type { CodeTarget, LoadCode } from './CodeDrawer.tsx';
import { EvidenceViewer, type LoadEvidence } from './EvidenceViewer.tsx';
import { useComponents } from './OrderScreen.tsx';
import { buildProgress, type AttemptTable, type Cell, type Change, type Progress, type StepRow } from './progress.ts';
import { CHECK_LABEL } from './wording.ts';

/** The drawer and its highlighter are loaded when code is first opened. */
const CodeDrawer = lazy(() => import('./CodeDrawer.tsx'));

/**
 * The progress of a run from its record, events and the component's check list. When the list cannot
 * be read, the check rows come from the events alone.
 *
 * @example
 * const progress = useProgress(client, run, events);
 */
export function useProgress(client: Client, run: Run, events: RunEvent[]): Progress {
  const { components } = useComponents(client);
  const checks = components?.find((c) => c.id === run.card.component)?.checks ?? [];
  return buildProgress({ attempts: run.attempts, events, checks, status: run.status });
}

/**
 * What {@link ProgressTable} reads on demand, for a run or, with `runId` `null`, for the demo record.
 *
 * @example
 * <ProgressTable progress={progress} {...loaders(client, run.id)} />
 */
export function loaders(client: Client, runId: string | null): { load: LoadEvidence; code: LoadCode } {
  return {
    load: (attempt, file) => (runId === null ? client.getDemoEvidence(attempt, file) : client.getEvidence(runId, attempt, file)),
    code: {
      source: (ref) => client.getCode(runId, ref),
      edit: (attempt, edit) => client.getEdit(runId, attempt, edit),
    },
  };
}

/** Class of a `Change` value: green only for a repair, red for anything still or newly failing. */
const CHANGE_CLASS: Record<Change, string> = { fixed: 'st-passed', broken: 'st-failed', 'still failing': 'st-failed', '=': '', '-': '' };

const VERDICT_CLASS: Record<string, string> = { passed: 'st-passed', failed: 'st-failed', invalid: 'st-failed', error: 'st-not-run', stopped: 'st-not-run' };

const ACTION_LABEL = { read: 'reads', search: 'searches', edit: 'edits' } as const;

/** A check state as a labelled pill; `-` stays plain. */
function State({ state }: { state: Cell }) {
  if (state === '-') return '-';
  return <span className={`pill st-${state}`}>{state === 'checking' ? 'checking' : CHECK_LABEL[state]}</span>;
}

/** A file name that opens its code. */
function FileButton({ label, name, open, onOpen }: { label: string; name: string; open: boolean; onOpen(): void }) {
  return <button type="button" className="link file" aria-label={name} aria-expanded={open} onClick={onOpen}>{label}</button>;
}

/** The target of the code a row can open, or `null` when the row offers none. */
function targetOf(row: StepRow, attempt: number, committed: boolean): CodeTarget | null {
  if (row.kind === 'executor') return { kind: 'executor', attempt };
  if (row.kind === 'check') return { kind: 'check', check: row.check };
  // A file has a whole diff only once its attempt is committed.
  return row.action === 'edit' && row.path !== null && committed ? { kind: 'edit', attempt, edits: row.edits, path: row.path } : null;
}

/** Props of {@link ProgressTable}. */
export interface ProgressTableProps {
  progress: Progress;
  load: LoadEvidence;
  code: LoadCode;
}

/** The evidence file that is open. */
interface OpenFile {
  attempt: number;
  file: string;
}

/** Props of one attempt's section. */
interface AttemptProps {
  table: AttemptTable;
  load: LoadEvidence;
  open: OpenFile | null;
  onOpen(file: OpenFile | null): void;
  target: CodeTarget | null;
  onCode(target: CodeTarget): void;
}

/** One attempt: its verdict and duration, the numbered steps, its diff and evidence, and the opened file. */
function Attempt({ table, load, open, onOpen, target, onCode }: AttemptProps) {
  const { number, rows, verdict, duration, hasDiff, files, pending } = table;
  const opener = (file: string, label: string) => (
    <button
      key={file}
      type="button"
      className="link"
      aria-label={`${label} of attempt ${number}`}
      aria-expanded={open?.attempt === number && open.file === file}
      onClick={() => onOpen({ attempt: number, file })}
    >
      {label}
    </button>
  );
  const fileCell = (row: StepRow) => {
    const next = targetOf(row, number, hasDiff);
    const path = row.kind === 'action' ? row.path : row.file;
    const label = path ?? (row.kind === 'action' ? '-' : 'show code');
    if (!next) return label;
    const subject = row.kind === 'check' ? row.check : row.kind === 'executor' ? 'the executor' : 'the changes';
    return (
      <FileButton
        label={label}
        name={`${label}, code of ${subject} in attempt ${number}`}
        open={JSON.stringify(target) === JSON.stringify(next)}
        onOpen={() => onCode(next)}
      />
    );
  };

  return (
    <section className="attempt" aria-labelledby={`attempt-${number}`}>
      <div className="attempt-head">
        <h4 id={`attempt-${number}`}>Attempt {number}</h4>
        <p>
          Verdict: <span data-testid={`verdict-${number}`}>{verdict === '-' ? '-' : <span className={`pill ${VERDICT_CLASS[verdict] ?? ''}`}>{verdict}</span>}</span>
          {' · '}Duration: <span data-testid={`duration-${number}`}>{duration}</span>
        </p>
      </div>
      <div className="table-scroll">
        <table className="progress" aria-labelledby={`attempt-${number}`}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Step</th>
              <th scope="col">File</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.key}>
                <td>{i + 1}</td>
                <th scope="row">{row.kind === 'executor' ? 'Executor started' : row.kind === 'action' ? ACTION_LABEL[row.action] : row.check}</th>
                <td className="path">{fileCell(row)}</td>
                <td>{row.kind === 'check' ? <State state={row.state} /> : row.kind === 'executor' ? row.state : ''}</td>
              </tr>
            ))}
            {pending && (
              <tr className="loader">
                <td colSpan={4}>
                  <span className="working">
                    <span className="spinner" aria-hidden="true" data-testid="loader" />
                    {pending}
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="files">
        {hasDiff && opener('diff.patch', 'Show diff')}
        {files.map((f) => opener(f, f))}
      </p>
      {open?.attempt === number && <EvidenceViewer key={open.file} attempt={number} file={open.file} load={load} onClose={() => onOpen(null)} />}
    </section>
  );
}

/**
 * One step table per attempt, growing as the run goes on: the executor start, its file actions and every check,
 * each naming the responsible file, which opens its code in a drawer. While the run is active the latest table
 * ends with a loader row that says what is working. Each table has the attempt's verdict,
 * duration, code diff and evidence. Below them: the comparison of the checks of the two latest valid attempts,
 * then the reasons of the checks that failed or did not run.
 *
 * @example
 * <ProgressTable progress={progress} {...loaders(client, run.id)} />
 */
export function ProgressTable({ progress, load, code }: ProgressTableProps) {
  const [open, setOpen] = useState<OpenFile | null>(null);
  const [target, setTarget] = useState<CodeTarget | null>(null);
  const { attempts, comparison, reasons } = progress;
  if (attempts.length === 0) return <p>No attempt has started yet.</p>;

  return (
    <>
      {attempts.map((table) => (
        <Attempt key={table.number} table={table} load={load} open={open} onOpen={setOpen} target={target} onCode={setTarget} />
      ))}
      {comparison && (
        <>
          <h4 id="comparison-h">Change between attempts</h4>
          <div className="table-scroll">
            <table className="progress" aria-labelledby="comparison-h">
              <thead>
                <tr>
                  <th scope="col">Check</th>
                  <th scope="col">Attempt {comparison.before}</th>
                  <th scope="col">Attempt {comparison.after}</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {comparison.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.id}</th>
                    <td><State state={r.before} /></td>
                    <td><State state={r.after} /></td>
                    <td><span className={CHANGE_CLASS[r.change]}>{r.change}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {reasons.length > 0 && (
        <>
          <h4 id="reasons-h">Reasons</h4>
          <ul aria-labelledby="reasons-h" className="reasons">
            {reasons.map((r) => <li key={`${r.attempt}/${r.check}`}><code>{r.check}</code>, attempt {r.attempt}: {r.reason}</li>)}
          </ul>
        </>
      )}
      {target && (
        <Suspense fallback={<p role="status">Loading the code…</p>}>
          <CodeDrawer key={JSON.stringify(target)} target={target} code={code} load={load} onClose={() => setTarget(null)} />
        </Suspense>
      )}
    </>
  );
}
