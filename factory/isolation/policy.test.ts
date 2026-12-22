// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { generatePolicy } from './policy.ts';

const base = {
  workspaceDir: '/runs/1/workspace',
  repoRoot: '/repo',
  snapshotDir: '/repo/.factory/snapshots/abc/checker',
};

describe('generatePolicy', () => {
  const policy = generatePolicy({
    ...base,
    sourceEnv: { PATH: '/bin', LANG: 'en_US.UTF-8', GITHUB_TOKEN: 'secret', NPM_TOKEN: 'secret', MODEL_KEY: 'k' },
    extraEnvAllow: ['MODEL_KEY'],
  });

  it('writes only inside the workspace', () => {
    expect(policy.settings.permissions.allow).toContain('Edit(//runs/1/workspace/**)');
    expect(policy.settings.sandbox.filesystem.allowWrite).toEqual(['/runs/1/workspace']);
    expect(policy.settings.sandbox.filesystem.denyWrite).toContain('/repo');
  });

  it('denies the snapshot, evidence and release/push/merge commands', () => {
    const { deny } = policy.settings.permissions;
    expect(deny).toContain('Read(//repo/.factory/snapshots/abc/checker/**)');
    expect(deny).toContain('Edit(//repo/.factory/**)');
    for (const cmd of ['git push *', 'gh pr merge *', 'gh release *', 'npm publish *']) expect(deny).toContain(`Bash(${cmd})`);
  });

  it('requires the OS sandbox and allows no network domains by default', () => {
    expect(policy.settings.sandbox.enabled).toBe(true);
    expect(policy.settings.sandbox.failIfUnavailable).toBe(true);
    expect(policy.settings.sandbox.network.allowedDomains).toEqual([]);
  });

  it('scrubs the environment to the allow-list', () => {
    expect(policy.env).toEqual({ PATH: '/bin', LANG: 'en_US.UTF-8', MODEL_KEY: 'k' });
    expect(policy.env).not.toHaveProperty('GITHUB_TOKEN');
  });

  it('adds what the factory sets and records the names only', () => {
    const set = generatePolicy({ ...base, sourceEnv: { PATH: '/bin', GITHUB_TOKEN: 'secret' }, setEnv: { CLAUDE_CODE_OAUTH_TOKEN: 't' } });
    expect(set.env).toEqual({ PATH: '/bin', CLAUDE_CODE_OAUTH_TOKEN: 't' });
    expect(set.envAllowList).toContain('CLAUDE_CODE_OAUTH_TOKEN');
    expect(JSON.stringify([set.settings, set.envAllowList])).not.toContain('"t"');
  });
});
