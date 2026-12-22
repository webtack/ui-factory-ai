import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { runFixture, tmpDir, statuses } from './helpers.mjs';
import { loadComponent, COMPONENTS_DIR } from '../lib/components.mjs';

/**
 * Creates a components folder with one component per entry: `{id: {meta, checks, files}}`. `files` maps a check
 * file name (without `.mjs`) to its source.
 */
function makeComponents(spec) {
  const root = tmpDir();
  for (const [id, { meta, checks, files = {} }] of Object.entries(spec)) {
    fs.mkdirSync(path.join(root, id, 'checks'), { recursive: true });
    if (meta !== undefined) fs.writeFileSync(path.join(root, id, 'component.json'), typeof meta === 'string' ? meta : JSON.stringify(meta));
    if (checks !== undefined) fs.writeFileSync(path.join(root, id, 'checks.mjs'), checks);
    for (const [name, source] of Object.entries(files)) fs.writeFileSync(path.join(root, id, 'checks', `${name}.mjs`), source);
  }
  return root;
}

/** The source of a check file that defines the check `id`. */
const checkFile = (id) => `export default { id: '${id}', title: 't', async run() { return { status: 'passed', reason: null }; } };`;

/** `checks.mjs` and the check file of a component with the single check `id`. */
const oneCheck = (id) => ({
  checks: `import check from './checks/${id}.mjs';\nexport const CHECKS = [check];`,
  files: { [id]: checkFile(id) },
});

test('button is loaded with its label and checks', async () => {
  const button = await loadComponent('button', COMPONENTS_DIR);
  assert.equal(button.label, 'Button');
  assert.equal(button.source, 'src/button/Button.tsx');
  assert.ok(button.checks.length > 0);
});

test('default component is button: report names it and has the button checks', () => {
  const { status, report } = runFixture('good-button');
  assert.equal(status, 0);
  assert.equal(report.component, 'button');
  assert.ok('focus-reachable' in statuses(report));
});

test('unknown component exits 2 and reports no check as passed or failed', () => {
  const { status, report } = runFixture('good-button', ['--component', 'modal']);
  assert.equal(status, 2);
  assert.equal(report.verdict, 'error');
  assert.equal(report.component, 'modal');
  assert.ok(report.checks.every((c) => c.status === 'not-run'));
  assert.match(report.checks[0].reason, /Unknown component "modal"/);
});

test('an id that could leave the components folder is refused', async () => {
  await assert.rejects(loadComponent('../lib', COMPONENTS_DIR), /not a valid component id/);
});

test('a folder without checks is not a supported component', async () => {
  const dir = makeComponents({
    nochecks: { meta: { id: 'nochecks', label: 'No checks', source: 'src/x.tsx' }, checks: 'export const CHECKS = [];' },
    nofile: { meta: { id: 'nofile', label: 'No file', source: 'src/x.tsx' } },
  });
  await assert.rejects(loadComponent('nochecks', dir), /exports no checks/);
  await assert.rejects(loadComponent('nofile', dir), /no checks\.mjs/);
});

test('component.json must be valid and its id must equal the folder name', async () => {
  const dir = makeComponents({
    broken: { meta: '{ nope', ...oneCheck('x') },
    renamed: { meta: { id: 'other', label: 'L', source: 'src/x.tsx' }, ...oneCheck('x') },
    nolabel: { meta: { id: 'nolabel', source: 'src/x.tsx' }, ...oneCheck('x') },
  });
  await assert.rejects(loadComponent('broken', dir), /not valid JSON/);
  await assert.rejects(loadComponent('renamed', dir), /declares id "other"/);
  await assert.rejects(loadComponent('nolabel', dir), /no label/);
});

test("another component's checks are not loaded", async () => {
  const dir = makeComponents({
    alpha: { meta: { id: 'alpha', label: 'Alpha', source: 'src/a.tsx' }, ...oneCheck('alpha-check') },
    beta: { meta: { id: 'beta', label: 'Beta', source: 'src/b.tsx' }, ...oneCheck('beta-check') },
  });
  const alpha = await loadComponent('alpha', dir);
  assert.deepEqual(alpha.checks.map((c) => c.id), ['alpha-check']);
});

test('a component declares its source file; a declaration without one is unsupported', async () => {
  const dir = makeComponents({
    nosource: { meta: { id: 'nosource', label: 'No source' }, ...oneCheck('x') },
    blank: { meta: { id: 'blank', label: 'Blank', source: '  ' }, ...oneCheck('x') },
    ok: { meta: { id: 'ok', label: 'Ok', source: 'src/ok/Ok.tsx' }, ...oneCheck('x') },
  });
  await assert.rejects(loadComponent('nosource', dir), /no source/);
  await assert.rejects(loadComponent('blank', dir), /no source/);
  assert.equal((await loadComponent('ok', dir)).source, 'src/ok/Ok.tsx');
});

test('a listed check must be the one in the file named by its id', async () => {
  const meta = (id) => ({ id, label: 'L', source: 'src/x.tsx' });
  const list = "import check from './checks/a.mjs';\nexport const CHECKS = [check];";
  const dir = makeComponents({
    renamed: { meta: meta('renamed'), checks: list, files: { a: checkFile('b') } },
    inline: { meta: meta('inline'), checks: "export const CHECKS = [{ id: 'a', title: 't' }];" },
    copied: { meta: meta('copied'), checks: "export const CHECKS = [{ id: 'a', title: 't' }];", files: { a: checkFile('a') } },
    missing: { meta: meta('missing'), checks: list },
  });
  await assert.rejects(loadComponent('renamed', dir), /check "b" is not defined in checks\/b\.mjs/);
  await assert.rejects(loadComponent('inline', dir), /not defined in checks\/a\.mjs/);
  await assert.rejects(loadComponent('copied', dir), /not defined in checks\/a\.mjs/);
  await assert.rejects(loadComponent('missing', dir), /checks\/a\.mjs|Cannot find module/);
});
