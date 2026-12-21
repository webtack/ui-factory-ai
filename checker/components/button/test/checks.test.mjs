import test from 'node:test';
import assert from 'node:assert/strict';
import { runFixture, runGoodWithParams, runChecker, fixture, statuses } from '../../../test/helpers.mjs';

const PARAM_CHECKS = ['param-text', 'param-background', 'param-color', 'param-size', 'param-contrast'];
const BROWSER = ['focus-reachable', 'focus-visible', 'activate-enter', 'activate-space', 'disabled-inert', 'no-form-submit', ...PARAM_CHECKS, 'a11y-scan'];

test('good fixture passes every browser check and exits 0', () => {
  const { status, report } = runFixture('good-button');
  assert.equal(status, 0, JSON.stringify(report.checks));
  for (const id of BROWSER) assert.equal(statuses(report)[id], 'passed', id);
  assert.equal(report.verdict, 'passed');
});

test('div imitating a button fails focus-reachable with the Tab reason and exits 1', () => {
  const { status, report } = runFixture('div-button');
  assert.equal(status, 1);
  const check = report.checks.find((c) => c.id === 'focus-reachable');
  assert.equal(check.status, 'failed');
  assert.match(check.reason, /not reachable by Tab/);
  // Independent checks still run and are reported (both failures are listed).
  assert.equal(statuses(report)['activate-enter'], 'failed');
});

// Each broken fixture must fail exactly the check built for it, and nothing in the focus/activation group.
const BROKEN = {
  'no-focus-style': 'focus-visible',
  'fake-disabled': 'disabled-inert',
  'submit-button': 'no-form-submit',
  'unnamed-button': 'a11y-scan',
};
for (const [name, failing] of Object.entries(BROKEN)) {
  test(`${name} fails ${failing} only`, () => {
    const { status, report } = runFixture(name);
    assert.equal(status, 1);
    const failed = report.checks.filter((c) => c.status === 'failed').map((c) => c.id);
    assert.deepEqual(failed, [failing]);
  });
}

// A page that renders the defaults but one wrong value fails exactly the matching parameter check.
const WRONG = {
  'wrong-background': 'param-background',
  'wrong-color': 'param-color',
  'wrong-size': 'param-size',
  'wrong-text': 'param-text',
};
for (const [name, failing] of Object.entries(WRONG)) {
  test(`${name} fails ${failing} only, with expected and actual values`, () => {
    const { status, report } = runFixture(name);
    assert.equal(status, 1);
    assert.deepEqual(report.checks.filter((c) => c.status === 'failed').map((c) => c.id), [failing]);
    assert.match(report.checks.find((c) => c.id === failing).reason, /Ordered/);
  });
}

test('without params the five parameter checks run against the defaults', () => {
  const { report } = runFixture('good-button');
  assert.deepEqual(report.params, { text: 'Зберегти', background: 'navy', color: 'white', size: 'normal' });
  for (const id of PARAM_CHECKS) assert.equal(statuses(report)[id], 'passed', id);
});

test('a page rendering the ordered text, colours and size passes every check', () => {
  const { status, report } = runGoodWithParams({ text: 'Pay', background: 'red', color: 'white', size: 'xl' });
  assert.equal(status, 0, JSON.stringify(report.checks));
  assert.deepEqual(report.params, { text: 'Pay', background: 'red', color: 'white', size: 'xl' });
});

test('partial params: omitted parameters take their defaults', () => {
  const { status, report } = runGoodWithParams({ text: 'Pay', background: 'yellow', color: 'navy' });
  assert.equal(status, 0, JSON.stringify(report.checks));
  assert.deepEqual(report.params, { text: 'Pay', background: 'yellow', color: 'navy', size: 'normal' });
});

test('a page that ignores the order fails the parameter checks', () => {
  const { status, report } = runFixture('good-button', ['--params', '{"text":"Pay","size":"xl"}']);
  assert.equal(status, 1);
  const s = statuses(report);
  assert.equal(s['param-text'], 'failed');
  assert.equal(s['param-size'], 'failed');
  assert.equal(s['param-background'], 'passed');
  assert.match(report.checks.find((c) => c.id === 'param-size').reason, /24px/);
});

test('low-contrast pair rendered exactly as ordered fails param-contrast with the ratio', () => {
  const { status, report } = runFixture('low-contrast', ['--params', '{"background":"yellow","color":"white"}']);
  assert.equal(status, 1);
  const s = statuses(report);
  assert.equal(s['param-background'], 'passed');
  assert.equal(s['param-color'], 'passed');
  assert.equal(s['param-contrast'], 'failed');
  assert.match(report.checks.find((c) => c.id === 'param-contrast').reason, /1\.\d\d:1, below the required 4\.5:1/);
  // axe-core independently flags the same unreadable pair, so a11y-scan fails too.
  assert.equal(s['a11y-scan'], 'failed');
});

test('visual-reference is not-run without a reference and does not affect the exit code', () => {
  const { status, report } = runFixture('good-button');
  assert.equal(statuses(report)['visual-reference'], 'not-run');
  assert.equal(status, 0);
});

test('fixtures open in a browser and the counter responds to the mouse', async () => {
  const { chromium } = await import('@playwright/test');
  const { serveDirectory } = await import('../../../lib/server.mjs');
  const { fixture } = await import('../../../test/helpers.mjs');
  const browser = await chromium.launch();
  try {
    for (const name of ['good-button', 'div-button']) {
      const server = await serveDirectory(fixture(name));
      const page = await browser.newPage();
      await page.goto(server.url);
      await page.click('[data-testid="save-button"]');
      assert.equal(await page.textContent('[data-testid="save-counter"]'), '1', name);
      await page.close();
      await server.close();
    }
  } finally {
    await browser.close();
  }
});
