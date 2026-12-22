// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claudeExecutorEnv } from './token.ts';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'factory-token-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const settings = (content: string) => writeFileSync(join(dir, 'settings.json'), content);
const userSettings = JSON.stringify({ env: { CLAUDE_CODE_OAUTH_TOKEN: 'from-settings', OTHER_SECRET: 'x' }, permissions: {} });

describe('claudeExecutorEnv', () => {
  it('prefers the token of the environment', () => {
    settings(userSettings);
    expect(claudeExecutorEnv({ CLAUDE_CONFIG_DIR: dir, CLAUDE_CODE_OAUTH_TOKEN: 'from-env' }))
      .toEqual({ CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1', CLAUDE_CODE_OAUTH_TOKEN: 'from-env' });
  });

  it('takes only the token from the user settings', () => {
    settings(userSettings);
    expect(claudeExecutorEnv({ CLAUDE_CONFIG_DIR: dir }))
      .toEqual({ CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1', CLAUDE_CODE_OAUTH_TOKEN: 'from-settings' });
  });

  it('goes without a token when the settings are missing, broken or hold none', () => {
    const none = { CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1' };
    expect(claudeExecutorEnv({ CLAUDE_CONFIG_DIR: dir })).toEqual(none);
    for (const content of ['{not json', 'null', '{"env":{"CLAUDE_CODE_OAUTH_TOKEN":5}}']) {
      settings(content);
      expect(claudeExecutorEnv({ CLAUDE_CONFIG_DIR: dir })).toEqual(none);
    }
  });
});
