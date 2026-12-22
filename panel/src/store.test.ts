import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Client, Results, Run, RunEvent } from './api.ts';
import { RunStore, type EventSourceLike } from './store.ts';

const ev = (seq: number, type = 'status', data: Record<string, unknown> = {}): RunEvent => ({ seq, at: '2026-12-21T10:00:00Z', type, data });

class FakeSource implements EventSourceLike {
  listeners = new Map<string, ((e: { data: string }) => void)[]>();
  closed = false;
  readonly url: string;
  constructor(url: string) {
    this.url = url;
  }
  addEventListener(type: string, fn: (e: { data: string }) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  close(): void {
    this.closed = true;
  }
  emit(event: RunEvent): void {
    this.listeners.get(event.type)?.forEach((fn) => fn({ data: JSON.stringify(event) }));
  }
  fire(type: string): void {
    this.listeners.get(type)?.forEach((fn) => fn({ data: '{}' }));
  }
}

function setup(initial: { status: Run['status']; events: RunEvent[] }) {
  const server = { status: initial.status, events: [...initial.events] };
  const sources: FakeSource[] = [];
  const client = {
    getRun: vi.fn(async () => ({ id: 'run-1', status: server.status }) as Run),
    getResults: vi.fn(async () => ({ id: 'run-1', status: server.status, attempts: [] }) as unknown as Results),
    getEvents: vi.fn(async (_id: string, after = 0) => server.events.filter((e) => e.seq > after)),
    streamUrl: (_id: string, after: number) => `/stream?after=${after}`,
  } as unknown as Client;
  const store = new RunStore({ client, reconnectDelayMs: 1000, openStream: (url) => { const s = new FakeSource(url); sources.push(s); return s; } });
  return { server, sources, client, store };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('RunStore', () => {
  it('loads the run and full log, then follows the stream after the last seq', async () => {
    const { store, sources } = setup({ status: 'executing', events: [ev(1), ev(2)] });
    await store.attach('run-1');
    expect(store.getState().events.map((e) => e.seq)).toEqual([1, 2]);
    expect(sources[0].url).toBe('/stream?after=2');
    expect(store.getState().connection).toBe('live');
  });

  it('does not open a stream for a run that is not active', async () => {
    const { store, sources } = setup({ status: 'passed-awaiting-human', events: [ev(1)] });
    await store.attach('run-1');
    expect(sources).toHaveLength(0);
    expect(store.getState().connection).toBe('idle');
  });

  it('appends streamed events in order, ignoring duplicates, and refetches the run', async () => {
    const { store, sources, server, client } = setup({ status: 'executing', events: [ev(1)] });
    await store.attach('run-1');
    server.status = 'checking';
    sources[0].emit(ev(3, 'check-result', { check: 'build', status: 'passed' }));
    sources[0].emit(ev(2, 'status'));
    sources[0].emit(ev(2, 'status'));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().events.map((e) => e.seq)).toEqual([1, 2, 3]);
    expect(store.getState().run?.status).toBe('checking');
    expect((client.getRun as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(1);
  });

  it('follows executor activity from the stream', async () => {
    const { store, sources } = setup({ status: 'executing', events: [ev(1)] });
    await store.attach('run-1');
    sources[0].emit(ev(2, 'executor-activity', { attempt: 1, action: 'read', path: 'a.css' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().events.map((e) => e.type)).toEqual(['status', 'executor-activity']);
  });

  it('closes the stream on "end" and refreshes the final status', async () => {
    const { store, sources, server } = setup({ status: 'executing', events: [ev(1)] });
    await store.attach('run-1');
    server.status = 'passed-awaiting-human';
    sources[0].fire('end');
    await vi.advanceTimersByTimeAsync(0);
    expect(sources[0].closed).toBe(true);
    expect(store.getState().run?.status).toBe('passed-awaiting-human');
    expect(store.getState().connection).toBe('idle');
  });

  it('on a lost stream refetches the whole log (replay of missed events) and reopens after the delay', async () => {
    const { store, sources, server } = setup({ status: 'executing', events: [ev(1)] });
    await store.attach('run-1');
    // Events 2 and 3 happen while the stream is down and are never delivered by it.
    server.events.push(ev(2, 'check-result', { check: 'build', status: 'passed' }), ev(3, 'check-result', { check: 'focus-reachable', status: 'failed' }));
    sources[0].fire('error');
    expect(store.getState().connection).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().events.map((e) => e.seq)).toEqual([1, 2, 3]);
    expect(sources).toHaveLength(1); // not reopened before the delay
    await vi.advanceTimersByTimeAsync(1000);
    expect(sources).toHaveLength(2);
    expect(sources[1].url).toBe('/stream?after=3');
    expect(store.getState().connection).toBe('live');
  });

  it('refetches the log when the run ended before any stream was opened', async () => {
    const { store, sources, server } = setup({ status: 'approved', events: [ev(1)] });
    await store.attach('run-1');
    // Started and finished before the panel looked again.
    server.status = 'passed-awaiting-human';
    server.events.push(ev(2, 'check-result', { check: 'build', status: 'passed' }));
    await store.refresh();
    expect(store.getState().events.map((e) => e.seq)).toEqual([1, 2]);
    expect(sources).toHaveLength(0);
  });

  it('reports a load error instead of guessing', async () => {
    const { store, client } = setup({ status: 'executing', events: [] });
    (client.getRun as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('No such run: run-1'));
    await store.attach('run-1');
    expect(store.getState().error).toBe('No such run: run-1');
    expect(store.getState().run).toBeNull();
  });

  it('ignores a stale load after switching runs', async () => {
    const { store } = setup({ status: 'executing', events: [] });
    const first = store.attach('run-1');
    store.detach();
    await first;
    expect(store.getState().run).toBeNull();
  });
});
