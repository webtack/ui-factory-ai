import { useSyncExternalStore } from 'react';
import type { Client, Results, Run, RunEvent } from './api.ts';

/** The part of the browser `EventSource` the store uses; tests pass a mock. */
export interface EventSourceLike {
  addEventListener(type: string, listener: (event: { data: string }) => void): void;
  close(): void;
}

/** Event types the controller emits; the SSE stream names each event by its type. */
export const KNOWN_EVENT_TYPES = [
  'run-created', 'status', 'run-started', 'executor-started', 'executor-activity', 'executor-finished', 'check-started', 'check-result', 'preview-ready',
  'attempt-invalid', 'attempt-limit-reached', 'time-limit-reached', 'isolation-violation', 'start-refused', 'stop-requested', 'run-crashed',
] as const;

/** What the views render. Everything is derived from the controller's answers. */
export interface RunState {
  runId: string | null;
  run: Run | null;
  results: Results | null;
  events: RunEvent[];
  /** `live`: stream open; `reconnecting`: stream lost, log being refetched; `idle`: no stream (run settled or not started). */
  connection: 'idle' | 'live' | 'reconnecting';
  /** Last load error, shown by the views. */
  error: string | null;
}

/** Statuses in which the controller is working and the stream is worth keeping open. */
const ACTIVE = new Set(['executing', 'checking', 'rejected']);

/** Options of {@link RunStore}. */
export interface RunStoreOptions {
  client: Client;
  /** Opens an event stream; defaults to the browser `EventSource`. */
  openStream?: (url: string) => EventSourceLike;
  /** Delay before reopening a lost stream (default 1000 ms). */
  reconnectDelayMs?: number;
}

/**
 * Single store of the current run, fed by an initial fetch plus the server-sent event stream.
 *
 * The stream is only a signal that something happened: after each event the store refetches the
 * run and its results, so the views never rely on local guesses. When the stream drops, the store
 * refetches the *whole* event log (events may have been missed) before reopening the stream.
 *
 * @example
 * const store = new RunStore({ client: createClient() });
 * await store.attach('run-20261221-182030-ab12cd');
 * store.subscribe(() => render(store.getState()));
 */
export class RunStore {
  private state: RunState = { runId: null, run: null, results: null, events: [], connection: 'idle', error: null };
  private readonly listeners = new Set<() => void>();
  private readonly client: Client;
  private readonly openStream: (url: string) => EventSourceLike;
  private readonly reconnectDelayMs: number;
  private stream: EventSourceLike | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private refreshing: Promise<void> | null = null;
  private refreshAgain = false;
  private generation = 0;

  constructor(options: RunStoreOptions) {
    this.client = options.client;
    this.openStream = options.openStream ?? ((url) => new EventSource(url) as unknown as EventSourceLike);
    this.reconnectDelayMs = options.reconnectDelayMs ?? 1000;
  }

  /** Current state (a new object after every change). */
  getState = (): RunState => this.state;

  /** Subscribes to changes; returns the unsubscribe function. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<RunState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  /** Switches to a run: loads it and its full event log, then follows it while it is active. */
  async attach(runId: string): Promise<void> {
    this.detach();
    const generation = ++this.generation;
    this.set({ runId, run: null, results: null, events: [], connection: 'idle', error: null });
    try {
      const [run, results, events] = await Promise.all([this.client.getRun(runId), this.client.getResults(runId), this.client.getEvents(runId, 0)]);
      if (generation !== this.generation) return;
      this.set({ run, results, events });
      this.ensureStream();
    } catch (error) {
      if (generation === this.generation) this.set({ error: (error as Error).message });
    }
  }

  /** Stops following the current run. */
  detach(): void {
    this.generation++;
    this.closeStream();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.set({ runId: null, run: null, results: null, events: [], connection: 'idle', error: null });
  }

  /**
   * Refetches the run and results (calls made while one is in flight are coalesced into one more fetch). With
   * no stream open it also refetches the event log, after them, so a run that ended before a stream was opened
   * still has all its check results.
   */
  refresh(): Promise<void> {
    if (this.refreshing) {
      this.refreshAgain = true;
      return this.refreshing;
    }
    const runId = this.state.runId;
    if (!runId) return Promise.resolve();
    const generation = this.generation;
    this.refreshing = (async () => {
      try {
        do {
          this.refreshAgain = false;
          const [run, results] = await Promise.all([this.client.getRun(runId), this.client.getResults(runId)]);
          if (generation !== this.generation) return;
          if (!this.stream) {
            const events = await this.client.getEvents(runId, 0);
            if (generation !== this.generation) return;
            this.merge(events);
          }
          this.set({ run, results, error: null });
        } while (this.refreshAgain);
        this.ensureStream();
      } catch (error) {
        if (generation === this.generation) this.set({ error: (error as Error).message });
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private lastSeq(): number {
    return this.state.events.reduce((max, e) => Math.max(max, e.seq), 0);
  }

  private closeStream(): void {
    this.stream?.close();
    this.stream = null;
  }

  /** Opens the stream when the run is active and none is open. */
  private ensureStream(): void {
    const { runId, run } = this.state;
    if (!runId || !run || this.stream || this.timer || !ACTIVE.has(run.status)) return;
    this.open(runId);
  }

  private open(runId: string): void {
    const generation = this.generation;
    const source = this.openStream(this.client.streamUrl(runId, this.lastSeq()));
    this.stream = source;
    this.set({ connection: 'live' });
    const onEvent = (message: { data: string }): void => {
      if (generation !== this.generation) return;
      try {
        const event = JSON.parse(message.data) as RunEvent;
        this.merge([event]);
      } catch {
        // A payload that is not an event (for example `end`) only triggers a refresh.
      }
      void this.refresh();
    };
    for (const type of KNOWN_EVENT_TYPES) source.addEventListener(type, onEvent);
    source.addEventListener('end', () => {
      if (generation !== this.generation) return;
      this.closeStream();
      this.set({ connection: 'idle' });
      void this.refresh();
    });
    source.addEventListener('error', () => {
      if (generation !== this.generation || this.stream !== source) return;
      this.closeStream();
      this.set({ connection: 'reconnecting' });
      void this.recover(runId, generation);
    });
  }

  /** After a lost stream: replace the log with the full server log, refresh, then reopen after a delay. */
  private async recover(runId: string, generation: number): Promise<void> {
    // The cooldown timer is armed first, so a stream that fails again at once cannot cause a hot loop.
    this.timer = setTimeout(() => {
      this.timer = null;
      if (generation !== this.generation) return;
      this.set({ connection: 'idle' });
      this.ensureStream();
    }, this.reconnectDelayMs);
    try {
      const events = await this.client.getEvents(runId, 0);
      if (generation !== this.generation) return;
      this.set({ events });
      await this.refresh();
    } catch (error) {
      if (generation === this.generation) this.set({ error: (error as Error).message });
    }
  }

  /** Merges events by `seq` (duplicates from a replay are ignored) and keeps them ordered. */
  private merge(incoming: RunEvent[]): void {
    const bySeq = new Map(this.state.events.map((e) => [e.seq, e]));
    for (const e of incoming) bySeq.set(e.seq, e);
    this.set({ events: [...bySeq.values()].sort((a, b) => a.seq - b.seq) });
  }
}

/** React binding: the current state of a {@link RunStore}. */
export function useRunState(store: RunStore): RunState {
  return useSyncExternalStore(store.subscribe, store.getState);
}
