import { describe, expect, it } from 'vitest';
import type { Check, CheckStatus } from './api.ts';
import { attempt, checkEvents } from './fake.ts';
import { buildProgress } from './progress.ts';

const check = (id: string, status: CheckStatus): Check => ({ id, status, reason: status === 'passed' ? null : `${id} ${status}` });

describe('buildProgress', () => {
  const before = [check('a', 'failed'), check('b', 'passed'), check('c', 'failed'), check('d', 'passed'), check('e', 'not-run')];
  const after = [check('a', 'passed'), check('b', 'failed'), check('c', 'failed'), check('d', 'passed'), check('e', 'passed')];

  it('compares the two latest valid attempts with results', () => {
    const table = buildProgress({ attempts: [attempt(1), attempt(2)], events: [...checkEvents(1, before), ...checkEvents(2, after)], checkIds: ['a'], status: 'passed-awaiting-human' });
    expect(table.rows.map((r) => [r.id, r.change])).toEqual([['a', 'fixed'], ['b', 'broken'], ['c', 'still failing'], ['d', '='], ['e', '-']]);
    expect(table.rows[4].cells).toEqual(['not-run', 'passed']);
    expect(table.reasons.map((r) => `${r.attempt}${r.check}`)).toEqual(['1a', '1c', '1e', '2b', '2c']);
  });

  it('has no change for one attempt and leaves an invalid one out of the comparison', () => {
    expect(buildProgress({ attempts: [attempt(1)], events: checkEvents(1, before), checkIds: [], status: 'stopped' }).hasChange).toBe(false);
    const invalid = { ...attempt(2), invalid: true };
    const table = buildProgress({ attempts: [attempt(1), invalid], events: [...checkEvents(1, before), ...checkEvents(2, after)], checkIds: [], status: 'executing' });
    expect(table.hasChange).toBe(false);
    expect(table.columns[1].verdict).toBe('invalid');
  });

  it('reads "checking" only while the checker runs that attempt, otherwise "-"', () => {
    const input = { attempts: [attempt(1, null, null)], events: [], checkIds: ['a'] };
    expect(buildProgress({ ...input, status: 'checking' }).rows[0].cells).toEqual(['checking']);
    expect(buildProgress({ ...input, status: 'stopped' }).rows[0].cells).toEqual(['-']);
  });
});
