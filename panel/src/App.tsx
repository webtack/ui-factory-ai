import { useEffect, useMemo, useState } from 'react';
import { createClient, type Client } from './api.ts';
import { DemoScreen } from './DemoScreen.tsx';
import { OrderScreen } from './OrderScreen.tsx';
import { ResultScreen } from './ResultScreen.tsx';
import { RunScreen } from './RunScreen.tsx';
import { RunStore, useRunState } from './store.ts';
import { screenFor } from './wording.ts';

/** The run id in the URL hash (`#run=<id>`), so a reload keeps following the same run. */
const hashRunId = (): string | null => new URLSearchParams(window.location.hash.slice(1)).get('run');

/** Whether the URL hash asks for the demo record page. */
const isDemo = (): boolean => window.location.hash === '#demo';

/** Props of {@link App}. Tests inject a client and store. */
export interface AppProps {
  client?: Client;
  store?: RunStore;
}

/**
 * The panel: the order, requirement card, run and result screens over one run. The visible screen is derived from the
 * controller's status for the run, never from local guesses. `#demo` shows the read-only demo record instead.
 *
 * @example
 * createRoot(root).render(<App />);
 */
export function App(props: AppProps) {
  const client = useMemo(() => props.client ?? createClient(), [props.client]);
  const store = useMemo(() => props.store ?? new RunStore({ client }), [props.store, client]);
  const state = useRunState(store);
  const [demo, setDemo] = useState(isDemo);

  useEffect(() => {
    const follow = (): void => {
      setDemo(isDemo());
      const id = hashRunId();
      if (id && id !== store.getState().runId) void store.attach(id);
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
  return (
    <>
      <header>
        <h1>UI Component Factory</h1>
        <nav aria-label="Panel">
          <a href={state.runId ? `#run=${state.runId}` : '#'} aria-current={demo ? undefined : 'page'}>Run panel</a>
          <a href="#demo" aria-current={demo ? 'page' : undefined}>Demo record</a>
        </nav>
      </header>
      <main>
        {demo ? <DemoScreen client={client} /> : (
          <>
            {state.error && <p role="alert" className="error">{state.error}</p>}
            {screen === 'order' && <OrderScreen client={client} run={state.run} onCreated={(id) => { window.location.hash = `run=${id}`; }} onChanged={refresh} />}
            {screen === 'run' && state.run && <RunScreen client={client} run={state.run} results={state.results} events={state.events} connection={state.connection} onChanged={refresh} />}
            {screen === 'result' && state.run && <ResultScreen key={state.run.id} client={client} run={state.run} results={state.results} events={state.events} onChanged={refresh} />}
            {state.runId && <p><a href="#" onClick={() => { window.location.hash = ''; store.detach(); }}>New order</a></p>}
          </>
        )}
      </main>
    </>
  );
}
