import { useEffect, useMemo, useState } from 'react';
import { createClient, type Client } from './api.ts';
import { DemoScreen } from './DemoScreen.tsx';
import { OrderScreen } from './OrderScreen.tsx';
import { ResultScreen } from './ResultScreen.tsx';
import { RunScreen } from './RunScreen.tsx';
import { RunsScreen } from './RunsScreen.tsx';
import { RunStore, useRunState } from './store.ts';
import { screenFor } from './wording.ts';

/** The run id in the URL hash (`#run=<id>`), so a reload keeps following the same run. */
const hashRunId = (): string | null => new URLSearchParams(window.location.hash.slice(1)).get('run');

/** The page the URL hash asks for: the demo record (`#demo`), the run history (`#runs`) or the run panel. */
const hashPage = (): 'panel' | 'runs' | 'demo' => (window.location.hash === '#demo' ? 'demo' : window.location.hash === '#runs' ? 'runs' : 'panel');

/** Props of {@link App}. Tests inject a client and store. */
export interface AppProps {
  client?: Client;
  store?: RunStore;
}

/**
 * The panel: the order, requirement card, run and result screens over one run. The visible screen is derived from the
 * controller's status for the run, never from local guesses. `#runs` lists the stored runs and `#demo` shows the
 * read-only demo record instead. An address that names neither a run nor one of those pages (the `Run panel` link)
 * stops following the open run and shows a new order; the run itself is not affected.
 *
 * @example
 * createRoot(root).render(<App />);
 */
export function App(props: AppProps) {
  const client = useMemo(() => props.client ?? createClient(), [props.client]);
  const store = useMemo(() => props.store ?? new RunStore({ client }), [props.store, client]);
  const state = useRunState(store);
  const [page, setPage] = useState(hashPage);

  useEffect(() => {
    const follow = (): void => {
      const next = hashPage();
      setPage(next);
      const id = hashRunId();
      // `#runs` and `#demo` keep the open run followed; only the run panel without a run lets it go.
      if (id) { if (id !== store.getState().runId) void store.attach(id); }
      else if (next === 'panel') store.detach();
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => {
      window.removeEventListener('hashchange', follow);
      store.detach();
    };
  }, [store]);

  const refresh = (): Promise<void> => store.refresh();
  const screen = screenFor(state.run?.status ?? null);
  // A chosen run that has not arrived yet must not look like a new order. After a load error the order is offered.
  const loading = state.runId !== null && state.run === null && state.error === null;
  return (
    <>
      <header>
        <h1>UI Component Factory</h1>
        <nav aria-label="Panel">
          <a href="#" aria-current={page === 'panel' ? 'page' : undefined}>Run panel</a>
          <a href="#runs" aria-current={page === 'runs' ? 'page' : undefined}>Runs</a>
          <a href="#demo" aria-current={page === 'demo' ? 'page' : undefined}>Demo record</a>
        </nav>
      </header>
      <main>
        {page === 'demo' && <DemoScreen client={client} />}
        {page === 'runs' && <RunsScreen client={client} />}
        {page === 'panel' && (
          <>
            {state.error && <p role="alert" className="error">{state.error}</p>}
            {loading && <p role="status">Loading the run…</p>}
            {!loading && screen === 'order' && <OrderScreen client={client} run={state.run} onCreated={(id) => { window.location.hash = `run=${id}`; }} onChanged={refresh} />}
            {screen === 'run' && state.run && <RunScreen client={client} run={state.run} results={state.results} events={state.events} connection={state.connection} onChanged={refresh} />}
            {screen === 'result' && state.run && <ResultScreen key={state.run.id} client={client} run={state.run} results={state.results} events={state.events} onChanged={refresh} />}
          </>
        )}
      </main>
    </>
  );
}
