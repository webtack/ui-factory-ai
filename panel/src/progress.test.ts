import { describe, expect, it } from 'vitest';
import type { Check, CheckStatus, RunEvent } from './api.ts';
import { attempt, checkEvents } from './fake.ts';
import { buildProgress, type AttemptTable } from './progress.ts';

const check = (id: string, status: CheckStatus): Check => ({ id, status, reason: status === 'passed' ? null : `${id} ${status}` });
const listed = (...ids: string[]) => ids.map((id) => ({ id, file: `${id}.mjs` }));
const events = (...items: [string, Record<string, unknown>][]): RunEvent[] => items.map(([type, data], i) => ({ seq: i + 1, at: '', type, data: { attempt: 1, ...data } }));
/** Each row as `name state`. */
const rows = (table: AttemptTable) => table.rows.map((r) => (r.kind === 'check' ? `${r.check} ${r.state}` : r.kind === 'action' ? `${r.action} ${r.path}` : `executor ${r.state}`));

describe('buildProgress', () => {
  const before = [check('a', 'failed'), check('b', 'passed'), check('c', 'failed'), check('d', 'passed'), check('e', 'not-run')];
  const after = [check('a', 'passed'), check('b', 'failed'), check('c', 'failed'), check('d', 'passed'), check('e', 'passed')];

  it('compares the two latest valid attempts with results', () => {
    const progress = buildProgress({ attempts: [attempt(1), attempt(2)], events: [...checkEvents(1, before), ...checkEvents(2, after)], checks: listed('a'), status: 'passed-awaiting-human' });
    expect(progress.comparison).toMatchObject({ before: 1, after: 2 });
    expect(progress.comparison!.rows.map((r) => [r.id, r.change])).toEqual([['a', 'fixed'], ['b', 'broken'], ['c', 'still failing'], ['d', '='], ['e', '-']]);
    expect(progress.reasons.map((r) => `${r.attempt}${r.check}`)).toEqual(['1a', '1c', '1e', '2b', '2c']);
  });

  it('has no comparison for one attempt and leaves an invalid one out', () => {
    expect(buildProgress({ attempts: [attempt(1)], events: checkEvents(1, before), checks: [], status: 'stopped' }).comparison).toBeNull();
    const invalid = { ...attempt(2), invalid: true };
    const progress = buildProgress({ attempts: [attempt(1), invalid], events: [...checkEvents(1, before), ...checkEvents(2, after)], checks: [], status: 'executing' });
    expect(progress.comparison).toBeNull();
    expect(progress.attempts[1].verdict).toBe('invalid');
  });

  it('lists the steps in the order they happened and only once they started', () => {
    const log = events(
      ['executor-started', { executor: 'claude' }],
      ['executor-activity', { action: 'read', path: 'a.ts' }],
      ['executor-activity', { action: 'edit', path: 'b.css', edit: 1 }],
      ['executor-finished', {}],
      ['check-started', { check: 'build' }],
      ['check-result', { check: 'build', status: 'passed', reason: null }],
      ['check-started', { check: 'a' }],
    );
    const input = { attempts: [attempt(1, null, null)], events: log, checks: listed('build', 'a', 'b') };
    const table = buildProgress({ ...input, status: 'checking' }).attempts[0];
    expect(rows(table)).toEqual(['executor finished', 'read a.ts', 'edit b.css', 'build passed', 'a checking']);
    expect(table.rows[0]).toMatchObject({ file: 'factory/executors/claude.ts' });
    expect(table.rows[2]).toMatchObject({ edit: 1 });
    expect(table.rows[3]).toMatchObject({ file: 'build.mjs' });
    expect(table.files).not.toContain('report.md');
    expect(rows(buildProgress({ ...input, status: 'stopped' }).attempts[0]).at(-1)).toBe('a -');
  });

  it('updates a row in place when the report corrects a result', () => {
    const log = events(
      ['check-result', { check: 'build', status: 'passed', reason: null }],
      ['check-result', { check: 'a', status: 'passed', reason: null }],
      ['check-result', { check: 'build', status: 'not-run', reason: 'Checker error' }],
    );
    const table = buildProgress({ attempts: [attempt(1, null, 'error')], events: log, checks: [], status: 'environment-error' }).attempts[0];
    expect(rows(table)).toEqual(['build not-run', 'a passed']);
  });

  it('reads a run recorded without start events: results only', () => {
    const table = buildProgress({ attempts: [attempt(1)], events: checkEvents(1, before), checks: listed('a'), status: 'accepted' }).attempts[0];
    expect(table.rows.map((r) => r.kind)).toEqual(['check', 'check', 'check', 'check', 'check']);
    expect(table.files).toContain('report.md');
  });
});
