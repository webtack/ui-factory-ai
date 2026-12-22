// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createPreviewServer } from './preview-server.ts';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { get as httpGet, type Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApi, listen } from './api.ts';
import { loadConfig } from './config.ts';
import type { CheckerRunner } from './core/checker.ts';
import { FactoryController } from './controller.ts';
import { StubExecutor } from './executors/stub.ts';
import { createFixtureRepo, type FixtureRepo } from './isolation/fixture.ts';
import { createSnapshot, removeSnapshot, type Snapshot } from './isolation/snapshot.ts';
import { appendEdit } from './core/edits.ts';

const card = { component: 'button' };
let repo: FixtureRepo;
let snap: Snapshot;
let runsDir: string;
let server: Server;
let base: string;

/** While set, the checker waits for it, so a test can read the list during a run. */
let checkerGate: Promise<void> | null = null;

const checker: CheckerRunner = async ({ workspaceDir, reportDir }) => {
  await checkerGate;
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workspaceDir, encoding: 'utf8' }).trim();
  const report = { verdict: 'passed' as const, exitCode: 0 as const, commit: { sha, dirty: false }, command: 'fake', checks: [{ id: 'build', status: 'passed', reason: null }, { id: 'visual-reference', status: 'not-run', reason: 'No visual reference image was provided' }] };
  mkdirSync(reportDir, { recursive: true });
  mkdirSync(join(workspaceDir, 'dist'), { recursive: true });
  writeFileSync(join(workspaceDir, 'dist', 'index.html'), '<script src="/assets/a.js"></script>');
  mkdirSync(join(workspaceDir, 'dist', 'assets'), { recursive: true });
  writeFileSync(join(workspaceDir, 'dist', 'assets', 'a.js'), 'x');
  writeFileSync(join(reportDir, 'report.md'), '# report');
  writeFileSync(join(reportDir, 'report.json'), JSON.stringify(report));
  return { exitCode: 0, command: 'fake', reportDir, report, stopped: false };
};

beforeEach(async () => {
  repo = createFixtureRepo();
  snap = createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
  runsDir = mkdtempSync(join(tmpdir(), 'factory-api-'));
  const config = loadConfig({ budgetUsd: 3, repoRoot: repo.dir, runsDir, port: 0 });
  // A stand-in for an executor that can act on an instruction: it changes a file and calls no model.
  const executorFor = () => new StubExecutor((input) => writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), 'changed'));
  const controller = new FactoryController(config, { checker, executorFor, executorSetup: { name: 'fake', followsInstructions: true } });
  server = createApi(controller, config);
  const port = await listen(server, config);
  base = `http://127.0.0.1:${port}`;
});
afterEach(async () => {
  await new Promise((r) => server.close(r));
  removeSnapshot(repo.dir, repo.sha);
  rmSync(repo.dir, { recursive: true, force: true });
  rmSync(runsDir, { recursive: true, force: true });
});

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
};

async function approvedRun(): Promise<string> {
  const created = await call('POST', '/runs', { component: 'button', checkerDigest: snap.manifest.rootHash });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  expect((await call('POST', `/runs/${id}/submit`)).status).toBe(200);
  expect((await call('POST', `/runs/${id}/approve`, { cardHash: created.body.cardHash })).status).toBe(200);
  return id;
}

async function waitFor(id: string, status: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if ((await call('GET', `/runs/${id}`)).body.status === status) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`run never reached ${status}`);
}

describe('local API', () => {
  it('creates a run without a checker digest and states its source', async () => {
    const auto = await call('POST', '/runs', {});
    expect(auto.status).toBe(201);
    expect(auto.body).toMatchObject({ checkerDigest: snap.manifest.rootHash, checkerDigestSource: 'auto' });
    const supplied = await call('POST', '/runs', { checkerDigest: 'd' });
    expect(supplied.body).toMatchObject({ checkerDigest: 'd', checkerDigestSource: 'supplied' });
    expect((await call('POST', '/runs', { checkerDigest: 5 })).status).toBe(400);
  });

  it('creates a run from a component and an instruction, with no model', async () => {
    const res = await call('POST', '/runs', { component: 'button', instruction: 'Label it Pay' });
    expect(res.status).toBe(201);
    expect(res.body.card).toEqual({ component: 'button', instruction: 'Label it Pay' });
    expect(res.body.status).toBe('draft');
    const bare = await call('POST', '/runs', {});
    expect(bare.status).toBe(201);
    expect(bare.body.card).toEqual({ component: 'button' });
  });

  it('reads a run stored with a title, requirements and notes as a component, keeping its hash and approval', async () => {
    const created = await call('POST', '/runs', { checkerDigest: 'd' });
    const file = join(runsDir, created.body.id, 'run.json');
    const stored = JSON.parse(readFileSync(file, 'utf8'));
    Object.assign(stored, { order: 'old order', cardHash: 'old-hash', approval: { cardHash: 'old-hash', approvedAt: 'x' }, card: { title: 'Save', component: 'Save button', requirements: ['r'], notes: 'n', params: { text: 'Pay' } } });
    writeFileSync(file, JSON.stringify(stored));
    const read = await call('GET', `/runs/${created.body.id}`);
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({ card: { component: 'button' }, cardHash: 'old-hash', approval: { cardHash: 'old-hash' } });
    expect(read.body.card.requirements).toBeUndefined();
    expect(read.body.card.params).toBeUndefined();
    const card = await call('GET', `/runs/${created.body.id}/card`);
    expect(card.body).toEqual({ card: { component: 'button' }, cardHash: 'old-hash', approval: { cardHash: 'old-hash', approvedAt: 'x' } });
  });

  it('rejects unknown fields and an over-long instruction when creating a run and creates no run', async () => {
    const free = await call('POST', '/runs', { component: 'button', requirements: ['x'] });
    expect(free.status).toBe(400);
    expect(free.body.error).toContain('"requirements"');
    for (const body of [{ order: 'x' }, { card }, { instruction: 'x'.repeat(2001) }, { instruction: 5 }]) {
      expect((await call('POST', '/runs', body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await call('POST', '/runs', { params: { text: 'Pay' } })).body.error).toContain('"params"');
    expect((await call('POST', '/runs', { instruction: 'x'.repeat(2001) })).body.error).toContain('instruction');
    const edit = await call('PUT', `/runs/${(await call('POST', '/runs', {})).body.id}/card`, { card: { ...card, requirements: ['x'] } });
    expect(edit.status).toBe(400);
    expect(edit.body.error).toContain('"requirements"');
    expect((await call('GET', '/runs')).body.runs).toHaveLength(1);
  });

  it('lists the supported components, also on a dirty tree', async () => {
    writeFileSync(join(repo.dir, 'untracked.txt'), 'x');
    const listed = await call('GET', '/components');
    expect(listed.status).toBe(200);
    const [button] = listed.body.components;
    expect(button).toMatchObject({ id: 'button', label: 'Button', source: 'src/button/Button.tsx' });
    expect(button.declaration).toBeUndefined();
    expect((await call('POST', '/components', {})).status).toBe(405);
  });

  it('lists the checks of each component with a non-empty id and title, build first', async () => {
    const [button] = (await call('GET', '/components')).body.components;
    expect(button.checks[0].id).toBe('build');
    expect(button.checks.map((c: { id: string }) => c.id)).toContain('a11y-scan');
    expect(button.checks.map((c: { id: string }) => c.id)).toContain('focus-reachable');
    for (const check of button.checks) {
      expect(check.id.trim()).not.toBe('');
      expect(check.title.trim()).not.toBe('');
    }
  });

  it('serves requested edits, and check and executor code from the base commit only', async () => {
    const id = await approvedRun();
    await call('POST', `/runs/${id}/start`);
    await waitFor(id, 'passed-awaiting-human');
    appendEdit(join(runsDir, id, 'attempts', '1'), 1, 'src/button/note.txt', { old: null, new: 'changed', remark: 'Note the change.' });
    expect((await call('GET', `/runs/${id}/attempts/1/edits/1`)).body).toMatchObject({ path: 'src/button/note.txt', new: 'changed', cut: false, remark: 'Note the change.', remarkCut: false });
    expect((await call('GET', `/runs/${id}/attempts/1/edits/2`)).status).toBe(404);

    const file = 'checker/components/button/checks/focus-reachable.mjs';
    const committed = readFileSync(join(repo.dir, file), 'utf8');
    writeFileSync(join(repo.dir, file), 'changed after the run');
    const check = (await call('GET', `/runs/${id}/code/check/focus-reachable`)).body;
    expect(check).toEqual({ path: file, content: committed });
    expect((await call('GET', `/runs/${id}/code/executor`)).body.path).toBe('factory/executors/stub.ts');

    for (const path of ['check/unknown', 'check/..%2F..%2Fpackage.json', 'executor/claude', 'package.json', 'check']) {
      expect((await call('GET', `/runs/${id}/code/${path}`)).status, path).toBe(404);
    }
    const run = JSON.parse(readFileSync(join(runsDir, id, 'run.json'), 'utf8')) as Record<string, unknown>;
    writeFileSync(join(runsDir, id, 'run.json'), JSON.stringify({ ...run, baseSha: 'f'.repeat(40) }));
    expect((await call('GET', `/runs/${id}/code/check/focus-reachable`)).status).toBe(404);
  });

  it('rejects an unsupported component with a message naming it and creates no run', async () => {
    const res = await call('POST', '/runs', { component: 'modal' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unsupported component "modal". Supported components: button.');
    expect((await call('GET', '/runs')).body.runs).toHaveLength(0);
  });

  it('accepts button, with or without an explicit component, and rejects an unsupported edit', async () => {
    const created = await call('POST', '/runs', { component: 'button' });
    expect(created.status).toBe(201);
    expect(created.body.card.component).toBe('button');
    const edit = await call('PUT', `/runs/${created.body.id}/card`, { card: { ...card, component: 'modal' } });
    expect(edit.status).toBe(400);
    expect(edit.body.error).toContain('"modal"');
  });

  it('binds to 127.0.0.1 only', () => {
    expect((server.address() as AddressInfo).address).toBe('127.0.0.1');
  });

  it('creates, approves, starts, reports results and records a human decision', async () => {
    const id = await approvedRun();
    expect((await call('POST', `/runs/${id}/start`)).status).toBe(202);
    await waitFor(id, 'passed-awaiting-human');
    const results = await call('GET', `/runs/${id}/results`);
    expect(results.body).toMatchObject({ status: 'passed-awaiting-human', awaitingHumanDecision: true, accepted: false });
    expect(results.body.attempts[0].report.verdict).toBe('passed');
    expect((await call('POST', `/runs/${id}/decision`, { decision: 'accept' })).body.status).toBe('accepted');
  });

  it('replays events of a finished run in order', async () => {
    const id = await approvedRun();
    await call('POST', `/runs/${id}/start`);
    await waitFor(id, 'passed-awaiting-human');
    const all = (await call('GET', `/runs/${id}/events`)).body.events as { seq: number; type: string }[];
    expect(all.map((e) => e.seq)).toEqual(all.map((_, i) => i + 1));
    const later = (await call('GET', `/runs/${id}/events?after=2`)).body.events as { seq: number }[];
    expect(later[0].seq).toBe(3);
  });

  it('streams events over SSE and ends when the run settles', async () => {
    const id = await approvedRun();
    await call('POST', `/runs/${id}/start`);
    await waitFor(id, 'passed-awaiting-human');
    const res = await fetch(`${base}/runs/${id}/events/stream`);
    expect(res.headers.get('content-type')).toBe('text/event-stream');
    const text = await res.text();
    expect(text).toContain('event: run-started');
    expect(text).toContain('event: end');
  });

  it('stops a run that has not started', async () => {
    const id = await approvedRun();
    expect((await call('POST', `/runs/${id}/stop`)).status).toBe(202);
    expect((await call('GET', `/runs/${id}`)).body.status).toBe('stopped');
  });

  it('refuses a stale approval and an illegal decision', async () => {
    const created = await call('POST', '/runs', { checkerDigest: 'd' });
    const id = created.body.id as string;
    await call('POST', `/runs/${id}/submit`);
    await call('PUT', `/runs/${id}/card`, { card: { ...card, instruction: 'Changed' } });
    expect((await call('POST', `/runs/${id}/approve`, { cardHash: created.body.cardHash })).status).toBe(400);
    expect((await call('POST', `/runs/${id}/decision`, { decision: 'accept' })).status).toBe(409);
  });

  it('reports a refused start as 409 and keeps the run approved', async () => {
    const created = await call('POST', '/runs', { checkerDigest: 'wrong' });
    const id = created.body.id as string;
    await call('POST', `/runs/${id}/submit`);
    await call('POST', `/runs/${id}/approve`, { cardHash: created.body.cardHash });
    const start = await call('POST', `/runs/${id}/start`);
    expect(start.status).toBe(409);
    expect(start.body.error).toMatch(/digest mismatch/i);
    expect((await call('GET', `/runs/${id}`)).body.status).toBe('approved');
  });

  it('rejects requests whose Origin is not loopback', async () => {
    expect((await call('GET', '/runs', undefined, { origin: 'https://evil.example' })).status).toBe(403);
  });

  it('emits one check-result event per check, in report order', async () => {
    const id = await approvedRun();
    await call('POST', `/runs/${id}/start`);
    await waitFor(id, 'passed-awaiting-human');
    const events = (await call('GET', `/runs/${id}/events`)).body.events as { type: string; data: Record<string, string> }[];
    const checks = events.filter((e) => e.type === 'check-result').map((e) => `${e.data.check}:${e.data.status}`);
    expect(checks).toEqual(['build:passed', 'visual-reference:not-run']);
  });

  it('serves the diff and allow-listed evidence of an attempt as text, and nothing else', async () => {
    const id = await approvedRun();
    await call('POST', `/runs/${id}/start`);
    await waitFor(id, 'passed-awaiting-human');
    const diff = await fetch(`${base}/runs/${id}/attempts/1/diff`);
    expect(diff.status).toBe(200);
    expect(diff.headers.get('content-type')).toContain('text/plain');
    expect(await (await fetch(`${base}/runs/${id}/attempts/1/evidence/report.md`)).text()).toBe('# report');
    expect(await (await fetch(`${base}/runs/${id}/attempts/1/evidence/full.patch`)).text()).toContain('+changed');
    expect((await fetch(`${base}/runs/${id}/attempts/1/evidence/executor.log`)).status).toBe(404);
    expect((await fetch(`${base}/runs/${id}/attempts/1/evidence/..%2Frun.json`)).status).toBe(404);
  });

  it('serves the built panel with an index.html fallback and refuses path traversal', async () => {
    const panelDir = mkdtempSync(join(tmpdir(), 'factory-panel-'));
    writeFileSync(join(panelDir, 'index.html'), '<title>panel</title>');
    const config = loadConfig({ budgetUsd: 3, repoRoot: repo.dir, runsDir, port: 0 });
    const panel = createApi(new FactoryController(config), config, { panelDir });
    const port = await listen(panel, config);
    try {
      const root = await fetch(`http://127.0.0.1:${port}/`);
      expect(await root.text()).toContain('<title>panel</title>');
      expect(await (await fetch(`http://127.0.0.1:${port}/some/view`)).text()).toContain('<title>panel</title>');
      expect((await fetch(`http://127.0.0.1:${port}/missing.js`)).status).toBe(404);
      const escape = await fetch(`http://127.0.0.1:${port}/..%2f..%2fetc%2fpasswd`);
      expect(await escape.text()).not.toContain('root:'); // traversal is confined to the panel directory
      expect((await fetch(`http://127.0.0.1:${port}/`, { method: 'POST' })).status).toBe(405);
    } finally {
      await new Promise((r) => panel.close(r));
      rmSync(panelDir, { recursive: true, force: true });
    }
  });

  it('serves the preview of the newest build from a separate sandboxed server', async () => {
    const config = loadConfig({ budgetUsd: 3, repoRoot: repo.dir, runsDir, port: 0, previewPort: 0 });
    const controller = new FactoryController(config, { checker, executorFor: () => new StubExecutor() });
    const api = createApi(controller, config);
    const apiPort = await listen(api, config);
    const preview = createPreviewServer(controller, config);
    await new Promise<void>((r) => preview.listen(0, config.host, r));
    const previewPort = (preview.address() as AddressInfo).port;
    try {
      const created = await (await fetch(`http://127.0.0.1:${apiPort}/runs`, { method: 'POST', body: JSON.stringify({ checkerDigest: snap.manifest.rootHash }) })).json();
      const id = created.id as string;
      expect((await fetch(`http://127.0.0.1:${previewPort}/${id}/`)).status).toBe(404); // no build yet
      controller.submit(id);
      controller.approve(id, created.cardHash);
      await controller.start(id);
      const page = await fetch(`http://127.0.0.1:${previewPort}/${id}/`);
      expect(page.headers.get('content-security-policy')).toContain('sandbox');
      expect(await page.text()).toContain('src="./assets/a.js"');
      const asset = await fetch(`http://127.0.0.1:${previewPort}/${id}/assets/a.js`);
      expect(asset.status).toBe(200);
      // A sandboxed iframe has an opaque origin, so its `crossorigin` module script needs CORS to load.
      expect(asset.headers.get('access-control-allow-origin')).toBe('*');
      expect((await fetch(`http://127.0.0.1:${previewPort}/${id}/..%2Frun.json`)).status).toBe(404);
      const foreignHost = await new Promise<number>((resolve) => {
        httpGet({ host: '127.0.0.1', port: previewPort, path: `/${id}/`, headers: { host: 'evil.example' } }, (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        });
      });
      expect(foreignHost).toBe(403);
      const results = await (await fetch(`http://127.0.0.1:${apiPort}/runs/${id}/results`)).json();
      expect(results.previewUrl).toBe(`http://127.0.0.1:${config.previewPort}/${id}/`);
    } finally {
      await new Promise((r) => api.close(r));
      await new Promise((r) => preview.close(r));
    }
  });

  it('answers 404 for an unknown run', async () => {
    expect((await call('GET', '/runs/run-nope')).status).toBe(404);
  });
});

describe('executor that cannot follow an instruction (default configuration)', () => {
  let stubServer: Server;
  let stubBase: string;
  let stub: FactoryController;
  let able: FactoryController;

  beforeEach(async () => {
    const config = loadConfig({ budgetUsd: 3, repoRoot: repo.dir, runsDir, port: 0 });
    stub = new FactoryController(config, { checker });
    able = new FactoryController(config, { checker, executorSetup: { name: 'fake', followsInstructions: true } });
    stubServer = createApi(stub, config);
    stubBase = `http://127.0.0.1:${await listen(stubServer, config)}`;
  });
  afterEach(async () => { await new Promise((r) => stubServer.close(r)); });

  const send = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(stubBase + path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  };

  it('reports the stub', async () => {
    expect(await send('GET', '/executor')).toEqual({ status: 200, body: { name: 'stub', followsInstructions: false } });
    expect((await send('POST', '/executor')).status).toBe(405);
  });

  it('refuses the order and creates no run', async () => {
    const before = stub.store.list().length;
    const res = await send('POST', '/runs', { instruction: 'Label it Pay' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/"stub" executor.*--executor claude/);
    expect(stub.store.list()).toHaveLength(before);
  });

  it('refuses the edit and keeps the card and its approval', async () => {
    const id = (await send('POST', '/runs', {})).body.id as string;
    stub.submit(id);
    stub.approve(id, stub.store.read(id).cardHash);
    const before = stub.store.read(id);
    const res = await send('PUT', `/runs/${id}/card`, { card: { component: 'button', instruction: 'Label it Pay' } });
    expect(res.status).toBe(400);
    expect(stub.store.read(id)).toEqual(before);
  });

  it('refuses to start a stored run with an instruction and records why', async () => {
    const run = await able.createRun({ instruction: 'Label it Pay' });
    able.submit(run.id);
    able.approve(run.id, run.cardHash);
    const res = await send('POST', `/runs/${run.id}/start`);
    expect(res.status).toBe(409);
    expect(res.body.error).toContain('cannot follow an instruction');
    expect(stub.store.read(run.id).status).toBe('approved');
    expect(stub.store.events(run.id).map((e) => e.type)).toContain('start-refused');
  });
});

describe('component result', () => {
  it('lists the folder and files of a passed run, and nothing before it', async () => {
    const id = await approvedRun();
    expect((await call('GET', `/runs/${id}/results`)).body.component).toBeNull();
    await call('POST', `/runs/${id}/start`);
    await waitFor(id, 'passed-awaiting-human');
    const { component } = (await call('GET', `/runs/${id}/results`)).body;
    expect(component.path).toBe(`${join(runsDir, id, 'component')}/`);
    expect(component.files).toEqual(['Button.test.tsx', 'Button.tsx', 'button.css', 'note.txt']);
  });
});

describe('demo record', () => {
  /** A minimal record in `evidence/` of the fixture project. */
  const record = (): string => {
    const dir = join(repo.dir, 'evidence');
    mkdirSync(join(dir, 'attempts', '1', 'report'), { recursive: true });
    writeFileSync(join(dir, 'run.json'), JSON.stringify({ id: 'run-demo', status: 'passed-awaiting-human', card, cardHash: 'h', approval: null, limits: {}, baseSha: null, attempts: [{ number: 1 }] }));
    writeFileSync(join(dir, 'events.jsonl'), JSON.stringify({ seq: 1, at: '', type: 'run-created', data: {} }) + '\n');
    writeFileSync(join(dir, 'demo.md'), '# demo');
    writeFileSync(join(dir, 'attempts', '1', 'report', 'report.json'), '{"verdict":"failed"}');
    writeFileSync(join(dir, 'attempts', '1', 'executor.log'), 'secret');
    writeFileSync(join(dir, 'attempts', '1', 'full.patch'), 'diff --git a/x b/x\n');
    return dir;
  };
  const text = async (path: string) => {
    const res = await fetch(base + path);
    return { status: res.status, body: await res.text() };
  };

  it('serves the record, results, events, summary and evidence', async () => {
    record();
    expect((await call('GET', '/demo')).body.status).toBe('passed-awaiting-human');
    expect((await call('GET', '/demo/results')).body.attempts[0].report).toEqual({ verdict: 'failed' });
    expect((await call('GET', '/demo/events')).body.events).toHaveLength(1);
    expect(await text('/demo/summary')).toEqual({ status: 200, body: '# demo' });
    expect(await text('/demo/attempts/1/evidence/report.json')).toEqual({ status: 200, body: '{"verdict":"failed"}' });
    expect(await text('/demo/attempts/1/evidence/full.patch')).toEqual({ status: 200, body: 'diff --git a/x b/x\n' });
  });

  it('refuses the executor log', async () => {
    record();
    const res = await text('/demo/attempts/1/evidence/executor.log');
    expect(res.status).toBe(404);
    expect(res.body).not.toContain('secret');
  });

  it('says that there is no record', async () => {
    const res = await call('GET', '/demo');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/No demo record/);
  });

  it('refuses a decision or a start and leaves the files unchanged', async () => {
    const file = join(record(), 'run.json');
    const before = readFileSync(file, 'utf8');
    expect((await call('POST', '/demo/decision', { decision: 'accept' })).status).toBe(405);
    expect((await call('POST', '/demo/start')).status).toBe(405);
    expect((await call('POST', '/runs/run-demo/decision', { decision: 'accept' })).status).toBe(404);
    expect(readFileSync(file, 'utf8')).toBe(before);
  });
});

describe('run list', () => {
  it('lists every run with the data of the history page', async () => {
    const first = await call('POST', '/runs', { checkerDigest: 'd' });
    const second = await call('POST', '/runs', { instruction: 'Label it Pay', checkerDigest: 'd' });
    const { runs } = (await call('GET', '/runs')).body as { runs: Record<string, unknown>[] };
    expect(runs.map((r) => r.id).sort()).toEqual([first.body.id, second.body.id].sort());
    const listed = runs.find((r) => r.id === second.body.id)!;
    expect(listed).toEqual({
      id: second.body.id, status: 'draft', component: 'button', instruction: 'Label it Pay',
      createdAt: second.body.history[0].at, attempts: 0, cardHash: second.body.cardHash, active: false,
    });
    expect('instruction' in runs.find((r) => r.id === first.body.id)!).toBe(false);
  });

  it('reports only the run this server is executing as active', async () => {
    let release!: () => void;
    checkerGate = new Promise((r) => { release = r; });
    try {
      const other = await call('POST', '/runs', { checkerDigest: 'd' });
      const id = await approvedRun();
      expect((await call('POST', `/runs/${id}/start`)).status).toBe(202);
      const { runs } = (await call('GET', '/runs')).body as { runs: { id: string; active: boolean }[] };
      expect(runs.filter((r) => r.active).map((r) => r.id)).toEqual([id]);
      expect(runs.find((r) => r.id === other.body.id)?.active).toBe(false);
      release();
      await waitFor(id, 'passed-awaiting-human');
    } finally {
      release();
      checkerGate = null;
    }
  });

  it('lists a record that cannot be read as unreadable and keeps the others', async () => {
    const good = await call('POST', '/runs', { checkerDigest: 'd' });
    mkdirSync(join(runsDir, 'run-broken'), { recursive: true });
    writeFileSync(join(runsDir, 'run-broken', 'run.json'), '{ not json');
    const res = await call('GET', '/runs');
    expect(res.status).toBe(200);
    expect(res.body.runs).toContainEqual({ id: 'run-broken', unreadable: true });
    expect(res.body.runs).toContainEqual(expect.objectContaining({ id: good.body.id, status: 'draft' }));
  });

  it('is empty when there is no run', async () => {
    rmSync(runsDir, { recursive: true, force: true });
    expect((await call('GET', '/runs')).body).toEqual({ runs: [] });
  });
});
