import { useEffect, useState } from 'react';
import type { Client, RunSummary } from './api.ts';
import { ACTIVE_STATUSES, STAGE_LABEL } from './wording.ts';

/** `2026-12-22T15:51:27.000Z` as `2026-12-22 15:51`, in UTC like the run id. */
const startTime = (iso: string): string => iso.slice(0, 16).replace('T', ' ');

/**
 * The history page (`#runs`): every run the controller stores, newest first. It offers no action itself; a run
 * id links to `#run=<id>`, where the run's own screen does. A run whose status is in progress but which this
 * server is not executing is marked, without claiming that it ended (another process may run it). The list is
 * loaded when the page opens. A run whose defect was seeded is marked `Seeded defect`.
 *
 * @example
 * <RunsScreen client={client} />
 */
export function RunsScreen({ client }: { client: Client }) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    // The controller lists oldest first.
    client.listRuns().then((list) => current && setRuns([...list].reverse()), (e: Error) => current && setError(e.message));
    return () => { current = false; };
  }, [client]);

  return (
    <section aria-labelledby="runs-h">
      <h2 id="runs-h">Runs</h2>
      {error && <p role="alert" className="error">The runs could not be loaded ({error}).</p>}
      {!error && runs === null && <p>Loading…</p>}
      {runs?.length === 0 && <p>There are no runs yet.</p>}
      {runs !== null && runs.length > 0 && (
        <div className="table-scroll">
          <table aria-labelledby="runs-h">
            <thead>
              <tr>
                <th scope="col">Started (UTC)</th>
                <th scope="col">Run</th>
                <th scope="col">Component</th>
                <th scope="col">Instruction</th>
                <th scope="col">Attempts</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => <RunRow key={run.id} run={run} />)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** One run of the list; an unreadable record has only its id and cannot be opened. */
function RunRow({ run }: { run: RunSummary }) {
  if (run.unreadable) {
    return (
      <tr>
        <td>-</td>
        <td className="path">{run.id}</td>
        <td colSpan={4} className="st-failed">The record of this run cannot be read.</td>
      </tr>
    );
  }
  return (
    <tr>
      <td className="when">{startTime(run.createdAt)}</td>
      <td className="path"><a href={`#run=${run.id}`}>{run.id}</a></td>
      <td>{run.component}</td>
      <td>{run.instruction ?? '-'}</td>
      <td>{run.attempts}</td>
      <td>
        {STAGE_LABEL[run.status]}
        {run.seededDefect && <><br /><span className="badge warn">Seeded defect</span></>}
        {ACTIVE_STATUSES.has(run.status) && !run.active && <><br /><span className="st-not-run">not running in this server</span></>}
      </td>
    </tr>
  );
}
