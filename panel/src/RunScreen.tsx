import { useEffect, useRef, useState } from 'react';
import type { Client, Results, Run, RunEvent } from './api.ts';
import { CostSummary } from './CostSummary.tsx';
import { PreviewFrame } from './PreviewFrame.tsx';
import { loaders, ProgressTable, useProgress } from './ProgressTable.tsx';
import { SeededDefectLabel } from './SeededDefectLabel.tsx';
import { ACTIVE_STATUSES, describeEvent, formatElapsed, STAGE_LABEL } from './wording.ts';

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
 * How long the run has executed against its time limit, counted from the controller's `run-started` event,
 * so a reload does not restart it. It renders nothing before that event or without a recorded limit.
 *
 * @example
 * <RunTime events={events} limitSeconds={run.limits.timeLimitSeconds} />
 */
function RunTime({ events, limitSeconds }: { events: RunEvent[]; limitSeconds?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const since = events.find((e) => e.type === 'run-started')?.at;
  if (!since || limitSeconds === undefined) return null;
  return (
    <p data-testid="run-time">
      <strong>Run time:</strong> {formatElapsed(now - Date.parse(since))} of {formatElapsed(limitSeconds * 1000).replace(/ 0 s$/, '')}
    </p>
  );
}

/**
 * How long the current stage has lasted, counted from the controller's last `status` event, so a reload does
 * not restart it. It only informs; the run's time limit is shown by {@link RunTime}.
 *
 * @example
 * <StageTimer events={events} />
 */
function StageTimer({ events }: { events: RunEvent[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const since = [...events].reverse().find((e) => e.type === 'status')?.at;
  return (
    <p className="working">
      <span className="spinner" aria-hidden="true" data-testid="working" />
      Working{since && <>, <span data-testid="elapsed">{formatElapsed(now - Date.parse(since))}</span> in this stage</>}
    </p>
  );
}

/**
 * The event log as readable lines. It follows new lines while scrolled to the end, and stays put once the
 * reader has scrolled up.
 *
 * @example
 * <EventList events={events} />
 */
function EventList({ events }: { events: RunEvent[] }) {
  const list = useRef<HTMLOListElement>(null);
  const atEnd = useRef(true);
  useEffect(() => {
    if (atEnd.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [events.length]);
  // A collapsed list has no height, so it is scrolled to the end when it is opened.
  const toEnd = (): void => { if (atEnd.current && list.current) list.current.scrollTop = list.current.scrollHeight; };
  return (
    <details onToggle={toEnd}>
    <summary>Event log</summary>
    <ol
      className="events"
      aria-label="Run events"
      ref={list}
      onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8; }}
    >
      {events.map((e) => <li key={e.seq}>{describeEvent(e)}</li>)}
    </ol>
    </details>
  );
}

/**
 * Screen 3, run: current stage with an activity indicator and the time spent in it, attempt number with its
 * limit, the cost of the attempts, a sandboxed live preview of the built component, the step tables
 * (executor activity and checks of each attempt), the collapsed event log as readable lines (never the
 * agent's conversation) and a stop button that shows "Stopping" until the controller reports `stopped`.
 *
 * @example
 * <RunScreen client={client} run={run} results={results} events={events} connection="live" onChanged={refresh} />
 */
export function RunScreen({ client, run, results, events, connection, onChanged }: RunScreenProps) {
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = run.attempts.length ? Math.max(...run.attempts.map((a) => a.number)) : 1;
  const limit = 1 + run.limits.maxFixAttempts;
  const progress = useProgress(client, run, events);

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
      {run.seededDefect && <SeededDefectLabel />}
      <p><strong>Stage:</strong> <span data-testid="stage">{STAGE_LABEL[run.status]}</span></p>
      <p><strong>Attempt:</strong> <span data-testid="attempt">{attempt} of {limit}</span> (the initial attempt plus {run.limits.maxFixAttempts} fixes, then a human decides)</p>
      {ACTIVE_STATUSES.has(run.status) && (
        <>
          <RunTime events={events} limitSeconds={run.limits.timeLimitSeconds} />
          <StageTimer events={events} />
        </>
      )}
      <CostSummary run={run} />
      {connection === 'reconnecting' && <p role="status" className="notice">Connection to the controller lost, reconnecting…</p>}

      <h3>Preview</h3>
      {results?.previewUrl
        ? <PreviewFrame url={results.previewUrl} />
        : <p>The preview appears after the first build.</p>}

      <h3>Progress</h3>
      <ProgressTable progress={progress} {...loaders(client, run.id)} />
      <EventList events={events} />

      {error && <p role="alert" className="error">{error}</p>}
      <button className="secondary" onClick={() => void stop()} disabled={stopping}>{stopping ? 'Stopping…' : 'Stop run'}</button>
      {stopping && <p role="status">Stopping: waiting for the controller to confirm.</p>}
    </section>
  );
}
