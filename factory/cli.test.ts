// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFixtureRepo } from './isolation/fixture.ts';

// A budget inherited from the developer's shell would hide a missing --budget.
const env = { ...process.env };
delete env.FACTORY_BUDGET_USD;
const run = (...args: string[]) => spawnSync('node', ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'factory/cli.ts', ...args], { encoding: 'utf8', env });

describe('factory CLI usage', () => {
  it('no longer requires --checker-digest and takes no order or card', () => {
    for (const flag of ['--order', '--card']) {
      const out = run('run', flag, 'x', '--budget', '1');
      expect(out.status).toBe(2);
      expect(out.stderr).toContain(`Unknown option '${flag}'`);
    }
    expect(run('nonsense').stderr).not.toContain('--order');
  });

  it('documents --time-limit and refuses a limit of zero', () => {
    expect(run('nonsense').stderr).toContain('--time-limit <seconds>');
    const out = run('run', '--time-limit', '0');
    expect(out.status).toBe(2);
    expect(out.stderr).toContain('timeLimitSeconds');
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

  it('requires a budget with the claude executor only', () => {
    const claude = run('run', '--executor', 'claude');
    expect(claude.status).toBe(2);
    expect(claude.stderr).toContain('budgetUsd');

    const repo = createFixtureRepo();
    try {
      // The unsupported component is refused after the configuration was accepted, so no run starts.
      const stub = run('run', '--component', 'modal', '--repo', repo.dir, '--runs', `${repo.dir}/runs-out`);
      expect(stub.stderr).toContain('Unsupported component "modal"');
      expect(stub.stderr).not.toContain('budgetUsd');
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
    expect(run('nonsense').stderr).toContain('[--budget <usd>]');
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

describe('factory CLI --seed-defect', () => {
  it('is documented', () => {
    expect(run('nonsense').stderr).toContain('--seed-defect');
  });

  it('refuses the claude executor with exit code 2', () => {
    for (const command of ['run', 'serve']) {
      const out = run(command, '--seed-defect', '--executor', 'claude', '--budget', '1');
      expect(out.status).toBe(2);
      expect(out.stderr).toContain('--seed-defect');
      expect(out.stderr).toContain('--executor claude');
    }
  });

  it('refuses a checkout without demo/defect with exit code 2 and creates no run', () => {
    const repo = createFixtureRepo();
    try {
      const out = run('run', '--seed-defect', '--yes', '--repo', repo.dir, '--runs', `${repo.dir}/runs-out`);
      expect(out.status).toBe(2);
      expect(out.stderr).toContain('"demo/defect" does not exist');
      expect(out.stderr).toContain('git fetch origin demo/defect:demo/defect');
      expect(existsSync(`${repo.dir}/runs-out`)).toBe(false);
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
  });
});
