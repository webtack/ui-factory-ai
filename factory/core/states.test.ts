// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { afterRejection, canTransition, EVENTS, IllegalTransitionError, STATUSES, transition } from './states.ts';

const LEGAL: [string, string, string][] = [
  ['draft', 'submit', 'awaiting-approval'],
  ['draft', 'edit', 'draft'],
  ['draft', 'stop', 'stopped'],
  ['awaiting-approval', 'approve', 'approved'],
  ['awaiting-approval', 'edit', 'awaiting-approval'],
  ['awaiting-approval', 'stop', 'stopped'],
  ['approved', 'start', 'executing'],
  ['approved', 'edit', 'awaiting-approval'],
  ['approved', 'stop', 'stopped'],
  ['executing', 'executor-done', 'checking'],
  ['executing', 'no-changes', 'handed-to-human'],
  ['executing', 'isolation-violation', 'isolation-violation'],
  ['executing', 'check-error', 'environment-error'],
  ['executing', 'stop', 'stopped'],
  ['executing', 'time-limit', 'handed-to-human'],
  ['checking', 'time-limit', 'handed-to-human'],
  ['rejected', 'time-limit', 'handed-to-human'],
  ['checking', 'check-passed', 'passed-awaiting-human'],
  ['checking', 'check-failed', 'rejected'],
  ['checking', 'check-error', 'environment-error'],
  ['checking', 'isolation-violation', 'isolation-violation'],
  ['checking', 'stop', 'stopped'],
  ['rejected', 'retry', 'executing'],
  ['rejected', 'give-up', 'handed-to-human'],
  ['rejected', 'stop', 'stopped'],
  ['passed-awaiting-human', 'accept', 'accepted'],
  ['passed-awaiting-human', 'decline', 'declined'],
];

describe('transition', () => {
  it.each(LEGAL)('%s + %s -> %s', (from, event, to) => {
    expect(transition(from as never, event as never)).toBe(to);
  });

  it('rejects every transition that is not in the legal list', () => {
    const legal = new Set(LEGAL.map(([f, e]) => `${f}|${e}`));
    for (const from of STATUSES) {
      for (const event of EVENTS) {
        if (legal.has(`${from}|${event}`)) continue;
        expect(canTransition(from, event)).toBe(false);
        expect(() => transition(from, event)).toThrow(IllegalTransitionError);
      }
    }
  });

  it('does not let approved go straight to accepted', () => {
    expect(() => transition('approved', 'accept')).toThrow(IllegalTransitionError);
  });
});

describe('afterRejection', () => {
  it('allows the initial attempt plus two fixes, then hands off', () => {
    expect(afterRejection(1, 2)).toBe('retry');
    expect(afterRejection(2, 2)).toBe('retry');
    expect(afterRejection(3, 2)).toBe('give-up');
  });
});
