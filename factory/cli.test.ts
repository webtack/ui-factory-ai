// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (...args: string[]) => spawnSync('node', ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'factory/cli.ts', ...args], { encoding: 'utf8' });

describe('factory CLI usage', () => {
  it('no longer requires --checker-digest', () => {
    const out = run('run', '--budget', '1');
    expect(out.status).toBe(2);
    expect(out.stderr).toContain('--order is required.');
    expect(out.stderr).not.toContain('--checker-digest are required');
  });

  it('documents the digest as optional', () => {
    expect(run('nonsense').stderr).toContain('[--checker-digest <hash>]');
  });
});
