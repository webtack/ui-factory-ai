import { useState } from 'react';
import type { Client, Results, Run, RunEvent } from './api.ts';
import { PreviewFrame } from './PreviewFrame.tsx';
import { describeEvent, STAGE_LABEL } from './wording.ts';

/** Props of {@link RunScreen}. */
export interface RunScreenProps {
  client: Client;
  run: Run;
  results: Results | null;
  /** Controller events in order. */
  events: RunEvent[];
  connection: 'idle' | 'live' | 'reconnecting';
  onChanged(): Promise<void> | void;
}

/**
 * Screen 3, run: current stage, attempt number with its limit, a sandboxed live preview of the
 * built component, the check results as readable events (never the agent's conversation) and a stop
 * button that shows "Stopping" until the controller reports `stopped`.
 *
 * @example
 * <RunScreen client={client} run={run} results={results} events={events} connection="live" onChanged={refresh} />
 */
export function RunScreen({ client, run, results, events, connection, onChanged }: RunScreenProps) {
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = run.attempts.length ? Math.max(...run.attempts.map((a) => a.number)) : 1;
  const limit = 1 + run.limits.maxFixAttempts;

  async function stop(): Promise<void> {
    setStopping(true);
    setError(null);
    try {
      await client.stop(run.id);
    } catch (e) {
      setError((e as Error).message);
      setStopping(false);
    }
    await onChanged();
  }

  return (
    <section aria-labelledby="run-h">
      <h2 id="run-h">3. Run</h2>
      <p><strong>Stage:</strong> <span data-testid="stage">{STAGE_LABEL[run.status]}</span></p>
      <p><strong>Attempt:</strong> <span data-testid="attempt">{attempt} of {limit}</span> (the initial attempt plus {run.limits.maxFixAttempts} fixes, then a human decides)</p>
      {connection === 'reconnecting' && <p role="status" className="notice">Connection to the controller lost, reconnecting…</p>}

      <h3>Preview</h3>
      {results?.previewUrl
        ? <PreviewFrame url={results.previewUrl} />
        : <p>The preview appears after the first build.</p>}

      <h3>Progress</h3>
      <ol className="events" aria-label="Run events">
        {events.map((e) => <li key={e.seq}>{describeEvent(e)}</li>)}
      </ol>

      {error && <p role="alert" className="error">{error}</p>}
      <button className="secondary" onClick={() => void stop()} disabled={stopping}>{stopping ? 'Stopping…' : 'Stop run'}</button>
      {stopping && <p role="status">Stopping: waiting for the controller to confirm.</p>}
    </section>
  );
}
