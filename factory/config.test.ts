// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('refuses a missing budget', () => {
    expect(() => loadConfig({})).toThrow(/budgetUsd/);
    expect(() => loadConfig(undefined)).toThrow(/budgetUsd/);
  });
  it('refuses a non-positive budget', () => {
    expect(() => loadConfig({ budgetUsd: 0 })).toThrow(/budgetUsd/);
  });
  it('applies defaults: two fix attempts, stub executor, loopback host', () => {
    const c = loadConfig({ budgetUsd: 5 });
    expect(c).toMatchObject({ maxFixAttempts: 2, executor: 'stub', host: '127.0.0.1' });
    expect(c.runsDir.endsWith('/runs')).toBe(true);
  });
  it('refuses a non-loopback host', () => {
    expect(() => loadConfig({ budgetUsd: 5, host: '0.0.0.0' })).toThrow(/loopback/);
  });
});
