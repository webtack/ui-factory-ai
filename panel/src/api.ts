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
  /** Values for the component's declared parameters (palette and size ids); an omitted one takes its default. */
  params?: Record<string, string>;
}

/** One parameter a component declares (text, a palette colour or one of a list of options). */
export interface ParamSpec {
  type: 'text' | 'palette' | 'options';
  label?: string;
  /** Name of the entry list under `palettes` (type `palette`). */
  palette?: string;
  /** Name of the entry list on the declaration, `sizes` (type `options`). */
  options?: string;
  minLength?: number;
  maxLength?: number;
  default: string;
}

/** A palette colour (`value`) or a size (`fontSize`). */
export interface ParamOption {
  id: string;
  label: string;
  value?: string;
  fontSize?: string;
}

/** The parameters a component declares; owned by the checker, shown by the panel. */
export interface ParamDeclaration {
  params: Record<string, ParamSpec>;
  palettes: Record<string, ParamOption[]>;
  sizes: ParamOption[];
}

/** One check the checker runs for a component: its id in the report and the title that states what is verified. */
export interface CheckInfo {
  id: string;
  title: string;
}

/** A component the checker supports (`GET /components`). */
export interface Component {
  /** Registry key sent in the card, for example `button`. */
  id: string;
  /** Name shown to the user, for example "Button". */
  label: string;
  /** Repository path of the component's source file, for example `src/button/Button.tsx`. */
  source: string;
  /** The parameters the component declares; empty `params` means none. */
  declaration: ParamDeclaration;
  /** Every check a run reports for this component, `build` first; shown read-only on the card. */
  checks: CheckInfo[];
}

/** Evidence of one attempt as stored in `run.json`. */
export interface Attempt {
  number: number;
  sha: string | null;
  invalid: boolean;
  verdict: 'passed' | 'failed' | 'error' | 'invalid' | 'stopped' | null;
}

/** The run record (`GET /runs/:id`). */
export interface Run {
  id: string;
  status: Status;
  card: Card;
  cardHash: string;
  approval: { cardHash: string; approvedAt: string } | null;
  limits: { maxFixAttempts: number; budgetUsd: number };
  /** Root hash of the checker the run is pinned to. */
  checkerDigest: string;
  /** `auto` when the controller computed the digest (not a human review), `supplied` when a caller gave it. */
  checkerDigestSource: 'auto' | 'supplied';
  attempts: Attempt[];
  note: string | null;
}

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
  limits: { maxFixAttempts: number; budgetUsd: number };
  previewUrl: string | null;
  attempts: (Attempt & { report: Report | null })[];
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
  /** Creates a run whose card is `component` with `params`; no free text is sent. */
  createRun(input: { component?: string; params?: Record<string, string> }): Promise<Run>;
  getRun(id: string): Promise<Run>;
  getResults(id: string): Promise<Results>;
  getEvents(id: string, after?: number): Promise<RunEvent[]>;
  editCard(id: string, card: Card): Promise<Run>;
  submit(id: string): Promise<Run>;
  approve(id: string, cardHash: string): Promise<Run>;
  start(id: string): Promise<Run>;
  stop(id: string): Promise<Run>;
  decide(id: string, decision: 'accept' | 'decline'): Promise<Run>;
  /** The diff of one attempt as text. */
  getDiff(id: string, attempt: number): Promise<string>;
  /** URL of a read-only evidence file of one attempt (`report.md`, `report.json`, `diff.patch`, `checker.log`). */
  evidenceUrl(id: string, attempt: number, file: string): string;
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
 * const run = await api.createRun({ component: component.id, params: { text: 'Pay' } }); // the controller computes the checker digest
 */
export function createClient(fetchFn: FetchLike = (input, init) => fetch(input, init)): Client {
  async function request<T>(method: string, path: string, body?: unknown, parse: 'json' | 'text' = 'json'): Promise<T> {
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
    return (parse === 'text' ? text : JSON.parse(text)) as T;
  }
  const run = (id: string): string => `/runs/${encodeURIComponent(id)}`;
  return {
    getComponents: async () => (await request<{ components: Component[] }>('GET', '/components')).components,
    createRun: (input) => request('POST', '/runs', input),
    getRun: (id) => request('GET', run(id)),
    getResults: (id) => request('GET', `${run(id)}/results`),
    getEvents: async (id, after = 0) => (await request<{ events: RunEvent[] }>('GET', `${run(id)}/events?after=${after}`)).events,
    editCard: (id, card) => request('PUT', `${run(id)}/card`, { card }),
    submit: (id) => request('POST', `${run(id)}/submit`),
    approve: (id, cardHash) => request('POST', `${run(id)}/approve`, { cardHash }),
    start: (id) => request('POST', `${run(id)}/start`),
    stop: (id) => request('POST', `${run(id)}/stop`),
    decide: (id, decision) => request('POST', `${run(id)}/decision`, { decision }),
    getDiff: (id, attempt) => request('GET', `${run(id)}/attempts/${attempt}/diff`, undefined, 'text'),
    evidenceUrl: (id, attempt, file) => `${run(id)}/attempts/${attempt}/evidence/${file}`,
    streamUrl: (id, after) => `${run(id)}/events/stream?after=${after}`,
  };
}
