import test from 'node:test';
import assert from 'node:assert/strict';
import { runFixture, statuses } from './helpers.mjs';

/** The progress lines of a checker output, parsed. */
const progress = (stdout) => stdout.split('\n').filter((l) => l.startsWith('@@check ')).map((l) => JSON.parse(l.slice('@@check '.length)));

test('reports every check when it starts and when it has a result, matching the report', () => {
  const { stdout, report } = runFixture('good-button');
  const lines = progress(stdout);
  // With a prebuilt --dist the build does not start, so it has a result only.
  assert.deepEqual(lines[0], { id: 'build', status: 'not-run', reason: report.checks[0].reason });
  const expected = report.checks.slice(1).flatMap((c) => [[c.id, 'running'], [c.id, c.status]]);
  assert.deepEqual(lines.slice(1).map((l) => [l.id, l.status]), expected);
});

test('an environment error after a progress result leaves no check failed or passed in the report', () => {
  const { status, stdout, report } = runFixture('good-button', ['--browser-path', '/nonexistent/browser']);
  assert.equal(status, 2);
  assert.equal(progress(stdout)[0].id, 'build');
  assert.ok(Object.values(statuses(report)).every((s) => s === 'not-run'));
});
