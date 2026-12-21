// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFixtureRepo } from './isolation/fixture.ts';

const run = (...args: string[]) => spawnSync('node', ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'factory/cli.ts', ...args], { encoding: 'utf8' });

describe('factory CLI usage', () => {
  it('no longer requires --checker-digest and takes no order or card', () => {
    for (const flag of ['--order', '--card']) {
      const out = run('run', flag, 'x', '--budget', '1');
      expect(out.status).toBe(2);
      expect(out.stderr).toContain(`Unknown option '${flag}'`);
    }
    expect(run('nonsense').stderr).not.toContain('--order');
  });

  it('rejects --params that is not a JSON object of text values', () => {
    for (const bad of ['nope', '[]', '{"size":5}', '{"requirements":"x"}']) {
      const out = run('run', '--params', bad, '--budget', '1');
      expect(out.status, bad).toBe(2);
    }
    expect(run('run', '--params', 'nope', '--budget', '1').stderr).toContain('--params must be a JSON object');
  });

  it('documents the digest as optional', () => {
    expect(run('nonsense').stderr).toContain('[--checker-digest <hash>]');
  });

  it('documents --component and --params', () => {
    expect(run('nonsense').stderr).toContain('--component <id>');
    expect(run('nonsense').stderr).toContain('--params <json>');
  });

  it('rejects an unsupported component before creating a run', () => {
    const repo = createFixtureRepo();
    try {
      const out = run('run', '--component', 'modal', '--budget', '1', '--repo', repo.dir, '--runs', `${repo.dir}/runs-out`);
      expect(out.status).toBe(2);
      expect(out.stderr).toContain('Unsupported component "modal". Supported components: button.');
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
  });
});
