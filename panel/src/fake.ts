import type { Attempt, Card, Check, CheckInfo, Client, Component, Executor, Results, Run, RunEvent, Status } from './api.ts';

/** The checks the fake controller reports for `button`: `build`, two own checks and the shared scan, as in the real listing. */
export const BUTTON_CHECKS: CheckInfo[] = [
  { id: 'build', title: 'The project builds with npm run build' },
  { id: 'focus-reachable', title: 'Button can be reached with Tab' },
  { id: 'activate-enter', title: 'Enter activates the button once' },
  { id: 'a11y-scan', title: 'axe-core finds no serious or critical violations' },
];

/** The fake controller's default component list: `button` with its checks. */
export const BUTTON_COMPONENT: Component = { id: 'button', label: 'Button', source: 'src/button/Button.tsx', checks: BUTTON_CHECKS };

/** In-memory stand-in for the controller, used by component tests. State changes only when a test or an action says so. */
export interface FakeServer {
  run: Run;
  events: RunEvent[];
  checks: Check[];
  diff: string;
  previewUrl: string | null;
  /** Component result of the run, `null` unless a test sets one. */
  result: Results['component'];
  calls: string[];
  /** Components the fake controller reports as supported. */
  components: Component[];
  /** When set, `getComponents` rejects with this message (the controller cannot be read). */
  componentsError: string | null;
  /** Executor the fake controller reports; one that can follow an instruction unless a test says otherwise. */
  executor: Executor;
  /** When set, `getExecutor` rejects with this message. */
  executorError: string | null;
}

/** A run record with sensible defaults. */
export function makeRun(patch: Partial<Run> = {}): Run {
  const card: Card = { component: 'button' };
  return {
    id: 'run-1', status: 'draft', card, cardHash: 'a'.repeat(64), approval: null,
    limits: { maxFixAttempts: 2, budgetUsd: 5 }, checkerDigest: 'c'.repeat(64), checkerDigestSource: 'auto', attempts: [], note: null, ...patch,
  };
}

/** An attempt record. */
export const attempt = (number: number, sha: string | null = 'f'.repeat(40), verdict: Attempt['verdict'] = 'passed'): Attempt => ({ number, sha, invalid: false, verdict });

/**
 * A fake controller client over a mutable {@link FakeServer}. Card edits, approval and start behave
 * like the real controller: an edit changes the version hash and voids the approval.
 */
export function fakeClient(server: FakeServer): Client {
  const log = (name: string): void => { server.calls.push(name); };
  return {
    getComponents: async () => {
      if (server.componentsError) throw new Error(server.componentsError);
      return structuredClone(server.components);
    },
    getExecutor: async () => {
      if (server.executorError) throw new Error(server.executorError);
      return { ...server.executor };
    },
    createRun: async (input) => { log(`createRun ${JSON.stringify(input)}`); return server.run; },
    getRun: async () => structuredClone(server.run),
    getResults: async () => ({
      id: server.run.id, status: server.run.status, awaitingHumanDecision: server.run.status === 'passed-awaiting-human',
      accepted: server.run.status === 'accepted', baseSha: null, limits: server.run.limits, previewUrl: server.previewUrl, component: server.result,
      attempts: server.run.attempts.map((a) => ({ ...a, report: { verdict: 'passed', commit: { sha: a.sha }, checks: server.checks } })),
    }) as Results,
    getEvents: async (_id, after = 0) => server.events.filter((e) => e.seq > after),
    editCard: async (_id, card) => {
      log(`editCard ${JSON.stringify(card)}`);
      server.run = { ...server.run, card, cardHash: `hash-of-${JSON.stringify(card)}`, approval: null, status: server.run.status === 'draft' ? 'draft' : 'awaiting-approval' };
      return server.run;
    },
    submit: async () => { log('submit'); server.run = { ...server.run, status: 'awaiting-approval' }; return server.run; },
    approve: async (_id, cardHash) => {
      log(`approve ${cardHash}`);
      server.run = { ...server.run, status: 'approved', approval: { cardHash, approvedAt: '2026-12-21T10:00:00Z' } };
      return server.run;
    },
    start: async () => { log('start'); server.run = { ...server.run, status: 'executing' }; return server.run; },
    stop: async () => { log('stop'); return server.run; },
    decide: async (_id, decision) => {
      log(`decide ${decision}`);
      server.run = { ...server.run, status: decision === 'accept' ? 'accepted' : 'declined' };
      return server.run;
    },
    getDiff: async () => server.diff,
    evidenceUrl: (id, n, file) => `/runs/${id}/attempts/${n}/evidence/${file}`,
    streamUrl: (id, after) => `/runs/${id}/events/stream?after=${after}`,
  };
}

/** A fake server in the given status. */
export function fakeServer(status: Status, patch: Partial<Omit<FakeServer, "run">> & { run?: Partial<Run> } = {}): FakeServer {
  const { run, ...rest } = patch;
  return { run: makeRun({ status, ...run }), events: [], checks: [], diff: '', previewUrl: null, result: null, calls: [],
    components: [BUTTON_COMPONENT], componentsError: null,
    executor: { name: 'claude', followsInstructions: true }, executorError: null, ...rest };
}
