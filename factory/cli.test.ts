// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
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

  it('refuses the removed --params option', () => {
    const out = run('run', '--params', '{"text":"Pay"}', '--budget', '1');
    expect(out.status).toBe(2);
    expect(out.stderr).toContain('--params');
  });

  it('documents the digest as optional', () => {
    expect(run('nonsense').stderr).toContain('[--checker-digest <hash>]');
  });

  it('documents --component and --instruction', () => {
    expect(run('nonsense').stderr).toContain('--component <id>');
    expect(run('nonsense').stderr).toContain('--instruction <text>');
    expect(run('nonsense').stderr).not.toContain('--params');
  });

  it('refuses an instruction with the default stub executor and creates no run', () => {
    const repo = createFixtureRepo();
    try {
      const out = run('run', '--instruction', 'Label it Pay', '--budget', '1', '--repo', repo.dir, '--runs', `${repo.dir}/runs-out`);
      expect(out.status).toBe(2);
      expect(out.stderr).toContain('Start the factory with --executor claude');
      expect(existsSync(`${repo.dir}/runs-out`)).toBe(false);
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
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
