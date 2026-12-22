// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('refuses the claude executor without a budget', () => {
    expect(() => loadConfig({ executor: 'claude' })).toThrow(/budgetUsd/);
  });
  it('refuses a non-positive or invalid budget for claude', () => {
    for (const budgetUsd of [0, -1, Number.NaN]) {
      expect(() => loadConfig({ executor: 'claude', budgetUsd })).toThrow(/budgetUsd/);
    }
  });
  it('keeps the budget of the claude executor', () => {
    expect(loadConfig({ executor: 'claude', budgetUsd: 5 }).budgetUsd).toBe(5);
  });
  it('needs no budget for the stub, named or not, and records zero', () => {
    for (const raw of [undefined, {}, { executor: 'stub' }]) expect(loadConfig(raw).budgetUsd).toBe(0);
  });
  it('ignores any budget given to the stub, valid or not', () => {
    for (const budgetUsd of [5, 0, -1, Number.NaN, 'x']) {
      expect(loadConfig({ budgetUsd }).budgetUsd).toBe(0);
      expect(loadConfig({ executor: 'stub', budgetUsd }).budgetUsd).toBe(0);
    }
  });
  it('applies defaults: two fix attempts, stub executor, loopback host', () => {
    const c = loadConfig({ budgetUsd: 5 });
    expect(c).toMatchObject({ maxFixAttempts: 2, executor: 'stub', host: '127.0.0.1' });
    expect(c.runsDir.endsWith('/runs')).toBe(true);
  });
  it('limits a run to 600 seconds by default and refuses a limit that is not usable', () => {
    expect(loadConfig({}).timeLimitSeconds).toBe(600);
    for (const timeLimitSeconds of [0, -1, Number.NaN, 1e7]) {
      expect(() => loadConfig({ timeLimitSeconds })).toThrow(/timeLimitSeconds/);
    }
  });
  it('refuses a non-loopback host', () => {
    expect(() => loadConfig({ budgetUsd: 5, host: '0.0.0.0' })).toThrow(/loopback/);
  });
});

describe('seeded defect mode', () => {
  it('is off by default and allowed with the stub', () => {
    expect(loadConfig({}).seedDefect).toBe(false);
    expect(loadConfig({ seedDefect: true }).seedDefect).toBe(true);
  });

  it('is refused with claude, naming both options, even without a budget', () => {
    expect(() => loadConfig({ seedDefect: true, executor: 'claude' })).toThrow(/--seed-defect.*--executor claude/);
  });
});
