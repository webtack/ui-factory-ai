// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFixtureRepo } from './isolation/fixture.ts';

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

  it('documents --component', () => {
    expect(run('nonsense').stderr).toContain('--component <id>');
  });

  it('rejects an unsupported component before creating a run', () => {
    const repo = createFixtureRepo();
    try {
      const out = run('run', '--order', 'a modal', '--component', 'modal', '--budget', '1', '--repo', repo.dir, '--runs', `${repo.dir}/runs-out`);
      expect(out.status).toBe(2);
      expect(out.stderr).toContain('Unsupported component "modal". Supported components: button.');
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
  });
});
