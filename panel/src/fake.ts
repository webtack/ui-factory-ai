import { ApiError, type Attempt, Card, Check, CheckInfo, Client, Component, Executor, RequestedEdit, Results, Run, Source, RunEvent, RunSummary, Status, Usage } from './api.ts';

/** The checks the fake controller reports for `button`: `build`, two own checks and the shared scan, as in the real listing. */
export const BUTTON_CHECKS: CheckInfo[] = [
  { id: 'build', title: 'The project builds with npm run build', file: 'checker/lib/checks/build.mjs' },
  { id: 'focus-reachable', title: 'Button can be reached with Tab', file: 'checker/components/button/checks/focus-reachable.mjs' },
  { id: 'activate-enter', title: 'Enter activates the button once', file: 'checker/components/button/checks/activate-enter.mjs' },
  { id: 'a11y-scan', title: 'axe-core finds no serious or critical violations', file: 'checker/lib/checks/a11y-scan.mjs' },
];

/** The fake controller's default component list: `button` with its checks. */
export const BUTTON_COMPONENT: Component = { id: 'button', label: 'Button', source: 'src/button/Button.tsx', checks: BUTTON_CHECKS };

/** In-memory stand-in for the controller, used by component tests. State changes only when a test or an action says so. */
export interface FakeServer {
  run: Run;
  events: RunEvent[];
  checks: Check[];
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
  /** Evidence texts keyed `<attempt>/<file>`; a missing key cannot be read. */
  evidence: Record<string, string>;
  /** Code keyed by ref (`check/<id>`, `executor`); a missing key cannot be read. */
  code: Record<string, Source>;
  /** Requested edits keyed `<attempt>/<edit>`; a missing key cannot be read. */
  edits: Record<string, RequestedEdit>;
  /** The run list, oldest first as the controller returns it. */
  runs: RunSummary[];
  /** When set, `listRuns` rejects with this message. */
  runsError: string | null;
  /** The record in `evidence/`, or `null` when there is none. */
  demo: { run: Run; events: RunEvent[]; summary: string } | null;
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
export const attempt = (number: number, sha: string | null = 'f'.repeat(40), verdict: Attempt['verdict'] = 'passed', usage?: Usage): Attempt =>
  ({ number, sha, invalid: false, verdict, startedAt: '2026-12-21T10:00:00Z', finishedAt: verdict ? '2026-12-21T10:01:05Z' : null, ...(usage ? { usage } : {}) });

/** The `check-result` events the controller logs for one attempt; `firstSeq` keeps several attempts apart. */
export const checkEvents = (number: number, checks: Check[], firstSeq = 100 * number): RunEvent[] =>
  checks.map((c, i) => ({ seq: firstSeq + i, at: '2026-12-21T10:01:00Z', type: 'check-result', data: { attempt: number, check: c.id, status: c.status, reason: c.reason } }));

/**
 * A fake controller client over a mutable {@link FakeServer}. Card edits, approval and start behave
 * like the real controller: an edit changes the version hash and voids the approval.
 */
export function fakeClient(server: FakeServer): Client {
  const log = (name: string): void => { server.calls.push(name); };
  const read = (attempt: number, file: string): string => {
    log(`evidence ${attempt}/${file}`);
    const text = server.evidence[`${attempt}/${file}`];
    if (text === undefined) throw new ApiError(404, `No ${file} for attempt ${attempt}`);
    return text;
  };
  const found = <T>(items: Record<string, T>, key: string, name: string): T => {
    log(`${name} ${key}`);
    const item = items[key];
    if (item === undefined) throw new ApiError(404, `No ${name} ${key}`);
    return item;
  };
  const demo = (): NonNullable<FakeServer['demo']> => {
    if (!server.demo) throw new ApiError(404, 'No demo record in evidence/');
    return server.demo;
  };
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
    listRuns: async () => {
      if (server.runsError) throw new Error(server.runsError);
      return structuredClone(server.runs);
    },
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
    getEvidence: async (_id, n, file) => read(n, file),
    getDemoRun: async () => structuredClone(demo().run),
    getDemoResults: async () => ({
      id: demo().run.id, status: demo().run.status, awaitingHumanDecision: false, accepted: false, baseSha: null, limits: demo().run.limits,
      previewUrl: null, component: null, attempts: demo().run.attempts.map((a) => ({ ...a, report: null })),
    }),
    getDemoEvents: async () => demo().events,
    getDemoSummary: async () => demo().summary,
    getDemoEvidence: async (n, file) => read(n, file),
    getCode: async (_id, ref) => found(server.code, ref, 'code'),
    getEdit: async (_id, attempt, edit) => found(server.edits, `${attempt}/${edit}`, 'edit'),
    streamUrl: (id, after) => `/runs/${id}/events/stream?after=${after}`,
  };
}

/** A fake server in the given status. */
export function fakeServer(status: Status, patch: Partial<Omit<FakeServer, "run">> & { run?: Partial<Run> } = {}): FakeServer {
  const { run, ...rest } = patch;
  return { run: makeRun({ status, ...run }), events: [], checks: [], previewUrl: null, result: null, calls: [],
    components: [BUTTON_COMPONENT], componentsError: null,
    executor: { name: 'claude', followsInstructions: true }, executorError: null, evidence: {}, code: {}, edits: {}, runs: [], runsError: null, demo: null, ...rest };
}
