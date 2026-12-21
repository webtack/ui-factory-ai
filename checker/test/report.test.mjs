import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runChecker, runFixture, fixture, tmpDir, statuses } from './helpers.mjs';
import { checkIds, checkList } from '../lib/checks.mjs';
import { CHECKS } from '../components/button/checks.mjs';

/** Every check id of a default (button) run, in report order. */
const CHECK_IDS = checkIds(CHECKS);

test('every check of a run has an id and a non-empty title, in report order, build first', () => {
  const list = checkList(CHECKS);
  assert.deepEqual(list.map((c) => c.id), CHECK_IDS);
  assert.equal(list[0].id, 'build');
  for (const c of list) assert.ok(c.title.trim().length > 0, c.id);
});

test('no report contains visual-reference', () => {
  assert.ok(!CHECK_IDS.includes('visual-reference'));
  const { report, outDir } = runFixture('good-button');
  assert.ok(!JSON.stringify(report).includes('visual-reference'));
  assert.ok(!fs.readFileSync(path.join(outDir, 'report.md'), 'utf8').includes('visual-reference'));
});

const STATUSES = ['passed', 'failed', 'not-run'];

/** Minimal structural validation of report.json. */
function assertReportShape(report) {
  assert.ok(['passed', 'failed', 'error'].includes(report.verdict));
  assert.ok([0, 1, 2].includes(report.exitCode));
  assert.ok(report.commit && 'sha' in report.commit && 'dirty' in report.commit);
  assert.equal(typeof report.command, 'string');
  assert.equal(report.component, 'button');
  assert.ok(!Number.isNaN(Date.parse(report.startedAt)) && !Number.isNaN(Date.parse(report.finishedAt)));
  assert.deepEqual(report.checks.map((c) => c.id), CHECK_IDS);
  for (const c of report.checks) {
    assert.ok(STATUSES.includes(c.status), c.id);
    assert.ok(c.reason === null || typeof c.reason === 'string');
  }
  assert.match(report.limits, /do not prove full accessibility/);
}

test('report.json is valid, report.md mentions limits, verdict matches exit code', () => {
  const { status, report, outDir } = runFixture('good-button', ['--out', path.join(tmpDir(), 'nested', 'out')]);
  assertReportShape(report);
  assert.equal(report.exitCode, status);
  assert.match(report.commit.sha, /^[0-9a-f]{40}$/);
  assert.equal(typeof report.commit.dirty, 'boolean');
  const md = fs.readFileSync(path.join(outDir, 'report.md'), 'utf8');
  assert.match(md, /do not prove full accessibility/);
  assert.match(md, /awaiting human acceptance/);
  assert.match(md, /Component: button/);
});

test('exit 2 for an unreachable browser, no check failed, report still written', () => {
  const { status, report } = runFixture('good-button', ['--browser-path', '/nonexistent/chromium']);
  assert.equal(status, 2);
  assertReportShape(report);
  assert.equal(report.verdict, 'error');
  assert.ok(!report.checks.some((c) => c.status === 'failed'));
});

test('exit 2 for a target that cannot be served', () => {
  const { status, report } = runChecker(['--target', tmpDir(), '--dist', path.join(tmpDir(), 'missing')]);
  assert.equal(status, 2);
  assert.ok(!report.checks.some((c) => c.status === 'failed'));
});

/** Creates a target project whose build script is `script`. */
function makeTarget(script) {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 't', scripts: { build: script } }));
  fs.writeFileSync(path.join(dir, 'source.txt'), 'original\n');
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init'], { cwd: dir });
  return dir;
}

test('failing build: build failed, browser checks not-run, exit 1', () => {
  const { status, report } = runChecker(['--target', makeTarget('exit 3')]);
  assert.equal(status, 1);
  const s = statuses(report);
  assert.equal(s.build, 'failed');
  for (const id of CHECK_IDS.filter((i) => i !== 'build')) assert.equal(s[id], 'not-run', id);
});

test('successful build is served and checked; the target source is not modified', () => {
  const dir = makeTarget(`cp -r ${fixture('good-button')} dist`);
  const before = fs.readFileSync(path.join(dir, 'source.txt'));
  const { status, report } = runChecker(['--target', dir]);
  assert.equal(status, 0, JSON.stringify(report.checks));
  assert.equal(statuses(report).build, 'passed');
  assert.deepEqual(fs.readFileSync(path.join(dir, 'source.txt')), before);
  // dist/ is build output; no tracked or source file changed.
  const tracked = execFileSync('git', ['diff', '--stat'], { cwd: dir, encoding: 'utf8' });
  assert.equal(tracked.trim(), '');
});
