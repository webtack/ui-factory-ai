import type { Attempt, Card, Check, Client, Component, ParamDeclaration, Results, Run, RunEvent, Status } from './api.ts';

/** The declaration of the `button` component as the checker owns it (same ids, values and defaults). */
export const BUTTON_DECLARATION: ParamDeclaration = {
  params: {
    text: { type: 'text', label: 'Text', minLength: 1, maxLength: 40, default: 'Зберегти' },
    background: { type: 'palette', palette: 'colors', label: 'Background colour', default: 'navy' },
    color: { type: 'palette', palette: 'colors', label: 'Text colour', default: 'white' },
    size: { type: 'options', options: 'sizes', label: 'Size', default: 'normal' },
  },
  palettes: {
    colors: [
      { id: 'white', label: 'White', value: '#ffffff' },
      { id: 'navy', label: 'Navy', value: '#1d3557' },
      { id: 'red', label: 'Red', value: '#b00020' },
      { id: 'yellow', label: 'Yellow', value: '#ffd60a' },
    ],
  },
  sizes: [
    { id: 'small', label: 'Small', fontSize: '14px' },
    { id: 'normal', label: 'Normal', fontSize: '16px' },
    { id: 'xl', label: 'Extra large', fontSize: '24px' },
  ],
};

/** The fake controller's default component list: `button` with its parameters. */
export const BUTTON_COMPONENT: Component = { id: 'button', label: 'Button', declaration: BUTTON_DECLARATION };

/** In-memory stand-in for the controller, used by component tests. State changes only when a test or an action says so. */
export interface FakeServer {
  run: Run;
  events: RunEvent[];
  checks: Check[];
  diff: string;
  previewUrl: string | null;
  calls: string[];
  /** Components the fake controller reports as supported. */
  components: Component[];
  /** When set, `getComponents` rejects with this message (the controller cannot be read). */
  componentsError: string | null;
}

/** A run record with sensible defaults. */
export function makeRun(patch: Partial<Run> = {}): Run {
  const card: Card = { title: 'Accessible Save button', component: 'button', requirements: ['Is a native button', 'Works with Enter and Space'] };
  return {
    id: 'run-1', order: 'Save button', status: 'draft', card, cardHash: 'a'.repeat(64), approval: null,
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
    createRun: async (input) => { log(`createRun ${JSON.stringify(input)}`); return server.run; },
    getRun: async () => structuredClone(server.run),
    getResults: async () => ({
      id: server.run.id, status: server.run.status, awaitingHumanDecision: server.run.status === 'passed-awaiting-human',
      accepted: server.run.status === 'accepted', baseSha: null, limits: server.run.limits, previewUrl: server.previewUrl,
      attempts: server.run.attempts.map((a) => ({ ...a, report: { verdict: 'passed', commit: { sha: a.sha }, checks: server.checks } })),
    }) as Results,
    getEvents: async (_id, after = 0) => server.events.filter((e) => e.seq > after),
    editCard: async (_id, card) => {
      log(`editCard ${card.title}`);
      server.run = { ...server.run, card, cardHash: `hash-of-${card.title}`, approval: null, status: server.run.status === 'draft' ? 'draft' : 'awaiting-approval' };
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
  return { run: makeRun({ status, ...run }), events: [], checks: [], diff: '', previewUrl: null, calls: [],
    components: [BUTTON_COMPONENT], componentsError: null, ...rest };
}
