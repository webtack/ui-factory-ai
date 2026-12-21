import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { runFixture, statuses } from './helpers.mjs';
import { loadComponent } from '../lib/components.mjs';
import { readParams, validateParams } from '../lib/params.mjs';
import { contrastRatio, MIN_CONTRAST } from '../lib/contrast.mjs';

const { declaration } = await loadComponent('button');

/** Pairs shared with the panel's contrast tests (panel/src/contrast.test.ts) through one JSON file. */
const { pairs: PAIRS } = JSON.parse(fs.readFileSync(new URL('./contrast-pairs.json', import.meta.url), 'utf8'));

test('contrast ratio matches the WCAG formula on the shared pairs', () => {
  for (const { fg, bg, ok } of PAIRS) assert.equal(contrastRatio(fg, bg) >= MIN_CONTRAST, ok, `${fg} on ${bg}`);
  assert.ok(Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 1e-9);
  assert.ok(Math.abs(contrastRatio('rgb(255, 255, 255)', 'rgb(255, 255, 255)') - 1) < 1e-9);
});

test('no params and partial params resolve to the declared defaults', () => {
  assert.deepEqual(readParams(declaration, null).values, { text: 'Зберегти', background: 'navy', color: 'white', size: 'normal' });
  assert.deepEqual(readParams(declaration, '{"size":"small"}').values, { text: 'Зберегти', background: 'navy', color: 'white', size: 'small' });
  assert.equal(readParams(declaration, '{"size":"small"}').entries.size.fontSize, '14px');
});

test('invalid params are named with the allowed values', () => {
  assert.match(validateParams(declaration, { background: 'hotpink' })[0], /background: "hotpink".*white, navy, red, yellow/);
  assert.match(validateParams(declaration, { size: 'huge' })[0], /size.*small, normal, xl/);
  assert.match(validateParams(declaration, { text: '' })[0], /^text:/);
  assert.match(validateParams(declaration, { text: 'x'.repeat(41) })[0], /^text:/);
  assert.match(validateParams(declaration, { icon: 'star' })[0], /icon: unknown parameter/);
  assert.deepEqual(validateParams(declaration, { text: 'Pay', background: 'navy', color: 'white', size: 'xl' }), []);
  assert.throws(() => readParams(declaration, '{ nope'), /not valid JSON/);
});

for (const bad of ['{ nope', '{"background":"hotpink"}', '{"size":"huge"}', '{"text":""}', '{"icon":"star"}']) {
  test(`--params ${bad} exits 2 and reports no check as passed or failed`, () => {
    const { status, report } = runFixture('good-button', ['--params', bad]);
    assert.equal(status, 2);
    assert.equal(report.verdict, 'error');
    assert.ok(report.checks.every((c) => c.status === 'not-run'));
    assert.match(report.checks[0].reason, /Invalid --params/);
  });
}

test('report.json and report.md state the params and the contrast limit', async () => {
  const path = await import('node:path');
  const { report, outDir } = runFixture('good-button', ['--params', '{"text":"Зберегти"}']);
  assert.equal(report.params.size, 'normal');
  assert.match(report.limits, /contrast checks cover the rendered text, colour pair and font size of one button/);
  assert.match(report.limits, /do not prove full accessibility/);
  const md = fs.readFileSync(path.join(outDir, 'report.md'), 'utf8');
  assert.match(md, /Params checked: text = "Зберегти", background = "navy", color = "white", size = "normal"/);
  assert.match(md, /contrast checks cover/);
  assert.equal(statuses(report)['param-contrast'], 'passed');
});
