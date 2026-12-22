/**
 * Typed client of the controller's local API (`factory-run-control`). The panel holds no business
 * rules: every status, limit and decision comes from these calls.
 */

/** Statuses a run can have (mirrors `factory/core/states.ts`). */
export type Status =
  | 'draft' | 'awaiting-approval' | 'approved' | 'executing' | 'checking' | 'rejected'
  | 'passed-awaiting-human' | 'handed-to-human' | 'environment-error' | 'isolation-violation'
  | 'stopped' | 'accepted' | 'declined';

/** The requirement card a human reviews and approves. */
export interface Card {
  /** Registry key of the component, for example `button`. */
  component: string;
  /** Free text for the executor; no automated check verifies it, the person who accepts does. */
  instruction?: string;
}

/** One check the checker runs for a component: its id in the report and the title that states what is verified. */
export interface CheckInfo {
  id: string;
  title: string;
  /** Repository path of the checker file that performs the check. */
  file: string;
}

/** A component the checker supports (`GET /components`). */
export interface Component {
  /** Registry key sent in the card, for example `button`. */
  id: string;
  /** Name shown to the user, for example "Button". */
  label: string;
  /** Repository path of the component's source file, for example `src/button/Button.tsx`. */
  source: string;
  /** Every check a run reports for this component, `build` first; shown read-only on the card. */
  checks: CheckInfo[];
}

/** The configured executor (`GET /executor`). */
export interface Executor {
  /** For example `stub` or `claude`. */
  name: string;
  /** False when the executor cannot act on a card's instruction; the controller then refuses one. */
  followsInstructions: boolean;
  /** Set while the server is in seeded defect mode: the version every attempt receives. */
  seededDefect?: { ref: string; sha: string };
}

/** What an attempt spent, as the executor reported it; `costUsd` is an estimate (mirrors `factory/executors/types.ts`). */
export type Usage = { status: 'reported'; costUsd: number } | { status: 'unknown' } | { status: 'no-model' };

/** Evidence of one attempt as stored in `run.json`. */
export interface Attempt {
  number: number;
  sha: string | null;
  invalid: boolean;
  verdict: 'passed' | 'failed' | 'error' | 'invalid' | 'stopped' | null;
  /** Absent until the executor returns, and on runs recorded before usage was; both mean unknown. */
  usage?: Usage;
  startedAt: string;
  /** `null` while the attempt is running. */
  finishedAt: string | null;
  /** Set once the checker has exited; absent or `null` when it has not run to the end. */
  checkerExitCode?: number | null;
}

/** The run record (`GET /runs/:id`). */
export interface Run {
  id: string;
  status: Status;
  card: Card;
  cardHash: string;
  approval: { cardHash: string; approvedAt: string } | null;
  /** `timeLimitSeconds` is absent on runs recorded before runs had a time limit. */
  limits: { maxFixAttempts: number; budgetUsd: number; timeLimitSeconds?: number };
  /** Root hash of the checker the run is pinned to. */
  checkerDigest: string;
  /** `auto` when the controller computed the digest (not a human review), `supplied` when a caller gave it. */
  checkerDigestSource: 'auto' | 'supplied';
  attempts: Attempt[];
  note: string | null;
  /** Set on a run executed in seeded defect mode. */
  seededDefect?: { ref: string; sha: string };
}

/**
 * One entry of the run list (`GET /runs`). A record the controller cannot read carries only its id.
 */
export type RunSummary =
  | { id: string; unreadable: true }
  | {
    id: string;
    unreadable?: false;
    status: Status;
    component: string;
    instruction?: string;
    createdAt: string;
    /** Number of attempts. */
    attempts: number;
    cardHash: string;
    /** True only while this server executes the run. */
    active: boolean;
    /** Present on a run whose defect was injected on purpose. */
    seededDefect?: true;
  };

/** Status of one check in a checker report. */
export type CheckStatus = 'passed' | 'failed' | 'not-run';

/** One check of a checker report. */
export interface Check {
  id: string;
  status: CheckStatus;
  reason: string | null;
}

/** Checker report of one attempt. */
export interface Report {
  verdict: 'passed' | 'failed' | 'error';
  commit: { sha: string | null };
  checks: Check[];
}

/** `GET /runs/:id/results`. */
export interface Results {
  id: string;
  status: Status;
  awaitingHumanDecision: boolean;
  accepted: boolean;
  baseSha: string | null;
  /** `timeLimitSeconds` is absent on runs recorded before runs had a time limit. */
  limits: { maxFixAttempts: number; budgetUsd: number; timeLimitSeconds?: number };
  previewUrl: string | null;
  /** The folder and files of the component a passed run produced; `null` when there is no result. */
  component: { path: string; files: string[] } | null;
  attempts: (Attempt & { report: Report | null })[];
}

/** A source file behind a step, as committed at the run's base commit. */
export interface Source {
  path: string;
  content: string;
}

/** What one edit or write step asked for; not necessarily what was kept. */
export interface RequestedEdit {
  path: string;
  /** Text to be replaced; `null` when the whole file was written. */
  old: string | null;
  new: string;
  /** True when the content was too long and was shortened. */
  cut: boolean;
  /** The last message the executor wrote before the edit; absent when there was none or it was not recorded. */
  remark?: string;
  /** True when the remark was too long and was shortened. */
  remarkCut?: boolean;
}

/** One line of the run's event log. */
export interface RunEvent {
  seq: number;
  at: string;
  type: string;
  data: Record<string, unknown>;
}

/** An API answer with a non-2xx status. `body` holds the parsed error payload (for example the reason a run was refused). */
export class ApiError extends Error {
  readonly status: number;
  readonly body: Record<string, unknown>;

  constructor(status: number, message: string, body: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/** The `fetch` signature the client needs; tests pass a mock. */
export type FetchLike = (input: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** Controller API client. */
export interface Client {
  /** The components the controller supports; the Order screen offers exactly these. */
  getComponents(): Promise<Component[]>;
  /** The executor the controller is set up with. */
  getExecutor(): Promise<Executor>;
  /** Creates a run whose card is `component` with the optional `instruction`. */
  createRun(input: { component?: string; instruction?: string }): Promise<Run>;
  /** Every stored run, oldest first. */
  listRuns(): Promise<RunSummary[]>;
  getRun(id: string): Promise<Run>;
  getResults(id: string): Promise<Results>;
  getEvents(id: string, after?: number): Promise<RunEvent[]>;
  editCard(id: string, card: Card): Promise<Run>;
  submit(id: string): Promise<Run>;
  approve(id: string, cardHash: string): Promise<Run>;
  start(id: string): Promise<Run>;
  stop(id: string): Promise<Run>;
  decide(id: string, decision: 'accept' | 'decline'): Promise<Run>;
  /**
   * A read-only evidence file of one attempt as text (`task.md`, `feedback.md`, `report.md`, `report.json`,
   * `checker.log`, `sha.txt`, `diff.patch`, `full.patch`). Rejects with {@link ApiError} when it cannot be read.
   *
   * @example
   * const diff = await client.getEvidence(run.id, 2, 'diff.patch');
   */
  getEvidence(id: string, attempt: number, file: string): Promise<string>;
  /** The run recorded in `evidence/`; rejects with a 404 {@link ApiError} when there is none. */
  getDemoRun(): Promise<Run>;
  getDemoResults(): Promise<Results>;
  getDemoEvents(): Promise<RunEvent[]>;
  /** The record's `demo.md`. */
  getDemoSummary(): Promise<string>;
  /** Like {@link Client.getEvidence}, for the demo record. */
  getDemoEvidence(attempt: number, file: string): Promise<string>;
  /**
   * The code behind a step: `ref` is `check/<id>` or `executor`. `runId` `null` means the demo record.
   *
   * @example
   * const source = await client.getCode(run.id, 'check/focus-reachable');
   */
  getCode(runId: string | null, ref: string): Promise<Source>;
  /** Requested edit `edit` of an attempt; `runId` `null` means the demo record. */
  getEdit(runId: string | null, attempt: number, edit: number): Promise<RequestedEdit>;
  /** URL of the server-sent event stream, replaying events after `after`. */
  streamUrl(id: string, after: number): string;
}

/**
 * Creates the API client.
 *
 * @param fetchFn defaults to the global `fetch`; the panel is served by the controller, so URLs are relative.
 * @example
 * const api = createClient();
 * const [component] = await api.getComponents();
 * const run = await api.createRun({ component: component.id, instruction: 'Label it Pay' }); // the controller computes the checker digest
 */
export function createClient(fetchFn: FetchLike = (input, init) => fetch(input, init)): Client {
  async function requestText(method: string, path: string, body?: unknown): Promise<string> {
    const res = await fetchFn(path, {
      method,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(text) as Record<string, unknown>;
      } catch {
        // Not JSON: the raw text becomes the message.
      }
      throw new ApiError(res.status, typeof payload.error === 'string' ? payload.error : text || `HTTP ${res.status}`, payload);
    }
    return text;
  }
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return JSON.parse(await requestText(method, path, body)) as T;
  }
  const run = (id: string): string => `/runs/${encodeURIComponent(id)}`;
  const record = (id: string | null): string => (id === null ? '/demo' : run(id));
  return {
    getComponents: async () => (await request<{ components: Component[] }>('GET', '/components')).components,
    getExecutor: () => request('GET', '/executor'),
    createRun: (input) => request('POST', '/runs', input),
    listRuns: async () => (await request<{ runs: RunSummary[] }>('GET', '/runs')).runs,
    getRun: (id) => request('GET', run(id)),
    getResults: (id) => request('GET', `${run(id)}/results`),
    getEvents: async (id, after = 0) => (await request<{ events: RunEvent[] }>('GET', `${run(id)}/events?after=${after}`)).events,
    editCard: (id, card) => request('PUT', `${run(id)}/card`, { card }),
    submit: (id) => request('POST', `${run(id)}/submit`),
    approve: (id, cardHash) => request('POST', `${run(id)}/approve`, { cardHash }),
    start: (id) => request('POST', `${run(id)}/start`),
    stop: (id) => request('POST', `${run(id)}/stop`),
    decide: (id, decision) => request('POST', `${run(id)}/decision`, { decision }),
    getEvidence: (id, attempt, file) => requestText('GET', `${run(id)}/attempts/${attempt}/evidence/${file}`),
    getDemoRun: () => request('GET', '/demo'),
    getDemoResults: () => request('GET', '/demo/results'),
    getDemoEvents: async () => (await request<{ events: RunEvent[] }>('GET', '/demo/events')).events,
    getDemoSummary: () => requestText('GET', '/demo/summary'),
    getDemoEvidence: (attempt, file) => requestText('GET', `/demo/attempts/${attempt}/evidence/${file}`),
    getCode: (id, ref) => request('GET', `${record(id)}/code/${ref}`),
    getEdit: (id, attempt, edit) => request('GET', `${record(id)}/attempts/${attempt}/edits/${edit}`),
    streamUrl: (id, after) => `${run(id)}/events/stream?after=${after}`,
  };
}
