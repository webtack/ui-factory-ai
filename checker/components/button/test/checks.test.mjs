import test from 'node:test';
import assert from 'node:assert/strict';
import { runFixture, statuses } from '../../../test/helpers.mjs';

const BROWSER = ['focus-reachable', 'focus-visible', 'activate-enter', 'activate-space', 'disabled-inert', 'no-form-submit', 'a11y-scan'];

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
