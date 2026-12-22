import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { latestPreviewDir } from './core/preview.ts';
import { EVIDENCE_DIR } from './core/git.ts';
import { readEdit } from './core/edits.ts';
import { checkSource, executorSource, type Source } from './core/sources.ts';
import type { RunEventRecord, RunRecord } from './core/store.ts';
import { serveStatic } from './static.ts';
import type { FactoryConfig } from './config.ts';
import { FactoryController, InstructionError } from './controller.ts';
import { parseCard, readStoredCard } from './core/card.ts';
import { IllegalTransitionError, TERMINAL } from './core/states.ts';
import { ComponentError } from './core/registry.ts';

/** Error with an HTTP status. */
class HttpError extends Error {
  readonly status: number;
  readonly body: Record<string, unknown>;

  constructor(status: number, message: string, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

/** Default location of the built panel (`npm run build -w panel`), next to this module's package. */
const DEFAULT_PANEL_DIR = fileURLToPath(new URL('../panel/dist', import.meta.url));

/** Attempt evidence files the panel may read (never executor logs, settings or isolation records). */
const EVIDENCE_FILES = new Set(['report.md', 'report.json', 'diff.patch', 'full.patch', 'checker.log', 'sha.txt', 'task.md', 'feedback.md']);

/** The evidence file a request names (`diff`, or `evidence/<name>`), if the panel may read it. */
function evidenceFile(kind: string | undefined, name: string | undefined): string {
  const file = kind === 'diff' ? 'diff.patch' : kind === 'evidence' ? (name ?? '') : '';
  if (!EVIDENCE_FILES.has(file)) throw new HttpError(404, 'Not found');
  return file;
}

/** Sends one evidence file of an attempt under `dir` (a run directory or the demo record) as plain text. */
function sendEvidence(res: ServerResponse, dir: string, number: string, file: string): void {
  sendText(res, join(dir, 'attempts', number, file === 'report.md' || file === 'report.json' ? join('report', file) : file), `No ${file} for attempt ${number}`);
}

/** Sends requested-edit record `edit` of an attempt under `dir`. */
function sendEdit(res: ServerResponse, dir: string, number: string, edit: string | undefined): void {
  const record = /^\d+$/.test(edit ?? '') ? readEdit(join(dir, 'attempts', number), Number(edit)) : null;
  if (!record) throw new HttpError(404, `No edit ${edit ?? ''} for attempt ${number}`);
  send(res, 200, record);
}

/**
 * Sends the code behind a step as committed at the run's base commit: `code/check/:id` or `code/executor`. The
 * server chooses the file from the check id or the run's recorded executor; a request cannot name a path.
 */
function sendCode(res: ServerResponse, parts: string[], run: RunRecord, events: RunEventRecord[], config: FactoryConfig): void {
  const [kind, id] = parts;
  let source: Source | null = null;
  if (kind === 'check' && parts.length === 2) {
    source = checkSource(config.repoRoot, run.baseSha, run.card.component, id);
  } else if (kind === 'executor' && parts.length === 1) {
    const started = events.find((e) => e.type === 'executor-started');
    source = executorSource(config.repoRoot, run.baseSha, String(started?.data.executor));
  }
  if (!source) throw new HttpError(404, 'The code is not available');
  send(res, 200, source);
}

/** Sends a file as plain text, or 404 with `missing`. */
function sendText(res: ServerResponse, path: string, missing: string): void {
  if (!existsSync(path)) throw new HttpError(404, missing);
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(readFileSync(path));
}

/**
 * The run recorded in `evidence/` of the project, read from disk and never written:
 * `GET /demo` (the record), `/demo/results`, `/demo/events`, `/demo/summary` (`demo.md`),
 * `/demo/attempts/:n/evidence/:file` (the same files as for a run; no executor logs),
 * `/demo/attempts/:n/edits/:k` and `/demo/code/...`. It answers 404 when
 * there is no record. It has no preview, because the record keeps no builds.
 */
function demoRoutes(res: ServerResponse, parts: string[], config: FactoryConfig): void {
  const dir = resolve(config.repoRoot, EVIDENCE_DIR);
  const recordFile = join(dir, 'run.json');
  if (!existsSync(recordFile)) throw new HttpError(404, `No demo record in ${EVIDENCE_DIR}/`);
  const run = JSON.parse(readFileSync(recordFile, 'utf8')) as RunRecord;
  run.card = readStoredCard(run.card);
  const [, route, number, kind, name] = parts;
  if (parts.length === 1) return send(res, 200, run);
  if (route === 'results' && parts.length === 2) return send(res, 200, resultsOf(run, dir, config, null));
  const events = (): RunEventRecord[] => {
    const file = join(dir, 'events.jsonl');
    const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
    return lines.map((line) => JSON.parse(line) as RunEventRecord);
  };
  if (route === 'events' && parts.length === 2) return send(res, 200, { events: events() });
  if (route === 'code') return sendCode(res, parts.slice(2), run, events(), config);
  if (route === 'summary' && parts.length === 2) return sendText(res, join(dir, 'demo.md'), 'The demo record has no summary');
  if (route === 'attempts' && /^\d+$/.test(number ?? '') && kind === 'edits') return sendEdit(res, dir, number, name);
  if (route === 'attempts' && /^\d+$/.test(number ?? '')) return sendEvidence(res, dir, number, evidenceFile(kind, name));
  throw new HttpError(404, 'Not found');
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** Whether a `Host` or `Origin` header names a loopback host (guards against DNS rebinding and cross-site calls). */
function isLoopbackHeader(value: string, isOrigin: boolean): boolean {
  try {
    const host = new URL(isOrigin ? value : `http://${value}`).hostname;
    return LOOPBACK_HOSTS.has(host) || LOOPBACK_HOSTS.has(`[${host}]`);
  } catch {
    return false;
  }
}

/** Reads and parses a JSON request body (at most 1 MiB). */
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 1024 * 1024) throw new HttpError(413, 'Request body is too large');
    chunks.push(chunk as Buffer);
  }
  if (!size) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object');
    return value as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
}

const send = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body) + '\n');
};

/** Streams events as Server-Sent Events: replay first, then new events until the run settles or the client leaves. */
function streamEvents(controller: FactoryController, id: string, after: number, req: IncomingMessage, res: ServerResponse): void {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
  let last = after;
  const flush = (): void => {
    for (const event of controller.store.events(id, last)) {
      res.write(`id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      last = event.seq;
    }
    const status = controller.store.read(id).status;
    const settled = TERMINAL.has(status) || status === 'passed-awaiting-human' || status === 'awaiting-approval' || status === 'draft' || status === 'approved';
    if (settled && controller.activeRunId !== id) {
      res.write(`event: end\ndata: ${JSON.stringify({ status })}\n\n`);
      clearInterval(timer);
      res.end();
    }
  };
  const timer = setInterval(flush, 250);
  req.on('close', () => clearInterval(timer));
  flush();
}

/**
 * Creates the local HTTP API of the controller. It must be bound to loopback only (see {@link listen}).
 *
 * Endpoints (JSON unless noted):
 * - `GET /components`: the supported components, `{components: [{id, label, source, checks}]}` (`checks` is `[{id, title}]`, every check the checker reports for
 *   the component, `build` first), read from the checker at `HEAD` (no clean tree needed)
 * - `GET /executor`: the configured executor, `{name, followsInstructions}` (and `seededDefect: {ref, sha}` in seeded defect mode); with `followsInstructions` false, a card
 *   with an instruction is refused at creation and edit (400) and at start (409)
 * - `POST /runs` `{component?, instruction?, checkerDigest?}`: create a run whose card is the component with that
 *   instruction (no language model; other fields such as `params`, `card` or `requirements` are rejected with 400);
 *   `component` defaults to `button`; an unsupported component or an instruction over 2000 characters is rejected with 400
 * - `GET /runs`: every stored run, oldest first, `{runs: [{id, status, component, instruction?, createdAt, attempts,
 *   cardHash, active, seededDefect?}]}` (`seededDefect: true` on a seeded run); a record that cannot be read is `{id, unreadable: true}`
 * - `GET /runs/:id`, `GET /runs/:id/card`
 * - `PUT /runs/:id/card` `{card}`: edit (voids an approval)
 * - `POST /runs/:id/submit`, `POST /runs/:id/approve` `{cardHash}`
 * - `POST /runs/:id/start` (202; the run continues in the background), `POST /runs/:id/stop`
 * - `POST /runs/:id/decision` `{decision: "accept" | "decline"}`
 * - `GET /runs/:id/results`: status, attempts, checker reports and `component` (`{path, files}` of a passed run, else `null`)
 * - `GET /runs/:id/events?after=N`: replay; `GET /runs/:id/events/stream`: Server-Sent Events
 * - `GET /runs/:id/attempts/:n/diff`, `GET /runs/:id/attempts/:n/evidence/:file`: read-only evidence as text
 * - `GET /runs/:id/attempts/:n/edits/:k`: requested edit `k` of an attempt, `{edit, path, old, new, cut}`, with `remark` and `remarkCut` when recorded
 * - `GET /runs/:id/code/check/:checkId`, `GET /runs/:id/code/executor`: `{path, content}` of the code at the
 *   run's base commit (404 when it is not available)
 * - `GET /demo`, `/demo/results`, `/demo/events`, `/demo/summary`, `/demo/attempts/:n/evidence/:file`: the record in
 *   `evidence/`, read-only (404 when there is none, 405 for any other method)
 * - any other `GET`: the built panel (`options.panelDir`, default `panel/dist`), with `index.html` as fallback
 *
 * @example
 * const server = createApi(controller, config);
 * await listen(server, config);
 */
export function createApi(controller: FactoryController, config: FactoryConfig, options: { panelDir?: string } = {}): Server {
  const panelDir = options.panelDir ?? DEFAULT_PANEL_DIR;
  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean);
    const method = req.method ?? 'GET';
    if (req.headers.host && !isLoopbackHeader(req.headers.host, false)) throw new HttpError(403, 'Host must be a loopback address');
    if (typeof req.headers.origin === 'string' && !isLoopbackHeader(req.headers.origin, true)) throw new HttpError(403, 'Cross-origin requests are not allowed');

    if (parts[0] === 'components' && parts.length === 1) {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return send(res, 200, { components: controller.listComponents() });
    }
    if (parts[0] === 'executor' && parts.length === 1) {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return send(res, 200, controller.executorSetup);
    }
    if (parts[0] === 'demo') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return demoRoutes(res, parts, config);
    }
    if (parts[0] !== 'runs') {
      if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
      const csp = `default-src 'self'; frame-src http://${config.host}:${config.previewPort} http://localhost:${config.previewPort}; img-src 'self' data:; style-src 'self' 'unsafe-inline'`;
      if (serveStatic(res, panelDir, url.pathname, true, { 'content-security-policy': csp })) return;
      throw new HttpError(404, 'Not found', { hint: 'The panel is not built. Run "npm run build -w panel".' });
    }
    if (parts.length === 1) {
      if (method === 'GET') return send(res, 200, { runs: controller.store.list().map((id) => summary(controller, id)) });
      if (method === 'POST') {
        const body = await readJson(req);
        const unknown = Object.keys(body).filter((key) => !['component', 'instruction', 'checkerDigest'].includes(key));
        if (unknown.length) throw new HttpError(400, `Unsupported field${unknown.length > 1 ? 's' : ''}: ${unknown.map((k) => JSON.stringify(k)).join(', ')}. A run is created from "component" and "instruction" only.`);
        if (body.checkerDigest !== undefined && typeof body.checkerDigest !== 'string') throw new HttpError(400, '"checkerDigest" must be a string when given');
        if (body.component !== undefined && typeof body.component !== 'string') throw new HttpError(400, '"component" must be a string when given');
        if (body.instruction !== undefined && typeof body.instruction !== 'string') throw new HttpError(400, '"instruction" must be a string when given');
        const run = await controller.createRun({ component: body.component, instruction: body.instruction, checkerDigest: body.checkerDigest });
        return send(res, 201, run);
      }
      throw new HttpError(405, 'Method not allowed');
    }

    const id = parts[1];
    if (!controller.store.has(id)) throw new HttpError(404, `No such run: ${id}`);
    const action = parts[2];
    if (!action && method === 'GET') return send(res, 200, controller.store.read(id));
    if (action === 'card' && method === 'GET') {
      const run = controller.store.read(id);
      return send(res, 200, { card: run.card, cardHash: run.cardHash, approval: run.approval });
    }
    if (action === 'card' && method === 'PUT') {
      const body = await readJson(req);
      return send(res, 200, controller.edit(id, parseCard(body.card)));
    }
    if (action === 'results' && method === 'GET') return send(res, 200, results(controller, id, config));
    if (action === 'code' && method === 'GET') return sendCode(res, parts.slice(3), controller.store.read(id), controller.store.events(id), config);
    if (action === 'attempts' && method === 'GET' && /^\d+$/.test(parts[3] ?? '')) {
      if (parts[4] === 'edits') return sendEdit(res, controller.store.dir(id), parts[3], parts[5]);
      return sendEvidence(res, controller.store.dir(id), parts[3], evidenceFile(parts[4], parts[5]));
    }
    if (action === 'events' && method === 'GET') {
      const after = Number(url.searchParams.get('after') ?? 0) || 0;
      if (parts[3] === 'stream') return streamEvents(controller, id, after, req, res);
      return send(res, 200, { events: controller.store.events(id, after) });
    }
    if (method === 'POST') {
      if (action === 'submit') return send(res, 200, controller.submit(id));
      if (action === 'approve') {
        const body = await readJson(req);
        if (typeof body.cardHash !== 'string') throw new HttpError(400, '"cardHash" is required: approve a specific card version');
        return send(res, 200, controller.approve(id, body.cardHash));
      }
      if (action === 'stop') return send(res, 202, controller.stop(id));
      if (action === 'decision') {
        const body = await readJson(req);
        if (body.decision !== 'accept' && body.decision !== 'decline') throw new HttpError(400, '"decision" must be "accept" or "decline"');
        return send(res, 200, controller.decide(id, body.decision));
      }
      if (action === 'start') {
        // Refusals (dirty tree, digest mismatch, another run) are reported now; the run itself continues in the background.
        const run = controller.store.read(id);
        if (run.status !== 'approved') throw new HttpError(409, `Run is "${run.status}", not "approved"`);
        const started = controller.start(id);
        started.catch((error: Error) => controller.store.log(id, 'run-crashed', { message: error.message }));
        await new Promise((r) => setTimeout(r, 50));
        const refusal = controller.store.events(id).find((e) => e.type === 'start-refused');
        if (refusal) throw new HttpError(409, String(refusal.data.reason));
        return send(res, 202, controller.store.read(id));
      }
    }
    throw new HttpError(404, 'Not found');
  };

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      if (res.headersSent) return void res.end();
      if (error instanceof HttpError) return send(res, error.status, { error: error.message, ...error.body });
      if (error instanceof ComponentError || error instanceof InstructionError) return send(res, 400, { error: error.message });
      if (error instanceof IllegalTransitionError) return send(res, 409, { error: error.message });
      const message = (error as Error).message;
      const status = /Invalid requirement card|Approval refused/.test(message) ? 400 : 500;
      send(res, status, { error: message });
    });
  });
}

/**
 * Run summary for the list endpoint. `createdAt` is the time of the first history entry, `instruction` is
 * present only when the card has one, `seededDefect` only on a seeded run, and `active` says whether this server is executing the run now (a run
 * started by another process, such as the CLI, is not). A record that cannot be read is `{id, unreadable: true}`,
 * so one damaged run does not fail the list.
 */
function summary(controller: FactoryController, id: string): Record<string, unknown> {
  try {
    const run = controller.store.read(id);
    return {
      id,
      status: run.status,
      component: run.card.component,
      instruction: run.card.instruction,
      createdAt: run.history[0].at,
      attempts: run.attempts.length,
      cardHash: run.cardHash,
      active: controller.activeRunId === id,
      seededDefect: run.seededDefect ? true : undefined,
    };
  } catch {
    return { id, unreadable: true };
  }
}

/**
 * The component a passed run produced: its folder (relative to the project when inside it) and the files in it,
 * or `null` when the run directory `runDir` has no result.
 */
function componentResult(runDir: string, config: FactoryConfig): { path: string; files: string[] } | null {
  const dir = resolve(runDir, 'component');
  if (!existsSync(dir)) return null;
  const inProject = relative(resolve(config.repoRoot), dir);
  const path = inProject.startsWith('..') || isAbsolute(inProject) ? dir : inProject;
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
  return { path: `${path.split(sep).join('/')}/`, files };
}

/** Status, attempts and the checker's reports for a run. */
function results(controller: FactoryController, id: string, config: FactoryConfig): Record<string, unknown> {
  const run = controller.store.read(id);
  const dir = controller.store.dir(id);
  /** URL of the sandboxed preview of the newest built attempt, or `null` before the first build. */
  const previewUrl = latestPreviewDir(dir, run.attempts.map((a) => a.number)) ? `http://${config.host}:${config.previewPort}/${id}/` : null;
  return resultsOf(run, dir, config, previewUrl);
}

/** The results of the record `run` stored in `dir`. */
function resultsOf(run: RunRecord, dir: string, config: FactoryConfig, previewUrl: string | null): Record<string, unknown> {
  const attempts = run.attempts.map((a) => {
    const file = join(dir, 'attempts', String(a.number), 'report', 'report.json');
    return { ...a, report: existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null };
  });
  return {
    id: run.id,
    status: run.status,
    awaitingHumanDecision: run.status === 'passed-awaiting-human',
    accepted: run.status === 'accepted',
    baseSha: run.baseSha,
    limits: run.limits,
    component: componentResult(dir, config),
    previewUrl,
    attempts,
  };
}

/**
 * Starts listening on the configured loopback address.
 *
 * @example
 * await listen(createApi(controller, config), config); // http://127.0.0.1:4177
 */
export function listen(server: Server, config: FactoryConfig): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, () => {
      const address = server.address();
      resolve(typeof address === 'object' && address ? address.port : config.port);
    });
  });
}
