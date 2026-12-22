import { useEffect, useState } from 'react';
import { ApiError, type Client, type Run, type RunEvent } from './api.ts';
import { ProgressTable, useProgress } from './ProgressTable.tsx';
import { STAGE_LABEL } from './wording.ts';

/** What the page shows once loaded; `null` means `evidence/` holds no record. */
type Record_ = { run: Run; events: RunEvent[]; summary: string } | null;

/**
 * The read-only page of the run recorded in `evidence/` (`#demo`): its summary, id, final status and the
 * progress table with diffs and evidence. It states that the defect was seeded on purpose and offers no
 * action on the run.
 *
 * @example
 * <DemoScreen client={client} />
 */
export function DemoScreen({ client }: { client: Client }) {
  const [record, setRecord] = useState<Record_ | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    Promise.all([client.getDemoRun(), client.getDemoEvents(), client.getDemoSummary()]).then(
      ([run, events, summary]) => current && setRecord({ run, events, summary }),
      (e: Error) => {
        if (!current) return;
        if (e instanceof ApiError && e.status === 404) setRecord(null);
        else setError(e.message);
      },
    );
    return () => { current = false; };
  }, [client]);

  return (
    <section aria-labelledby="demo-h">
      <h2 id="demo-h">Demo record</h2>
      {error && <p role="alert" className="error">The demo record could not be loaded ({error}).</p>}
      {!error && record === undefined && <p>Loading…</p>}
      {record === null && <p>There is no demo record in <code>evidence/</code>. Create one with <code>npm run demo</code>.</p>}
      {record && <Recorded client={client} {...record} />}
    </section>
  );
}

function Recorded({ client, run, events, summary }: { client: Client; run: Run; events: RunEvent[]; summary: string }) {
  const progress = useProgress(client, run, events);
  return (
    <>
      <p className="notice warn" data-testid="seeded">
        <strong>Seeded defect.</strong> The defect in this record was put there on purpose to show a rejection and a fix. It is not an agent mistake.
      </p>
      <p>Run <code>{run.id}</code></p>
      <p className="notice" data-testid="verdict"><strong>{STAGE_LABEL[run.status]}</strong></p>
      <h3>Progress</h3>
      <ProgressTable progress={progress} load={(attempt, file) => client.getDemoEvidence(attempt, file)} />
      <p className="notice">Automated accessibility checks cover only a subset of problems; a passing run does not prove the component is fully accessible.</p>
      <h3>Summary</h3>
      <pre tabIndex={0} className="summary">{summary}</pre>
    </>
  );
}
