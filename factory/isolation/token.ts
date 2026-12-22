import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Environment variable that holds the Claude Code login token (created with `claude setup-token`). */
export const TOKEN_VARIABLE = 'CLAUDE_CODE_OAUTH_TOKEN';

/**
 * Reads the one `env` entry the factory takes from the user's Claude Code settings. A missing or broken
 * file means there is no token; no other setting is read or returned.
 */
function tokenFromSettings(sourceEnv: NodeJS.ProcessEnv): string | undefined {
  const dir = sourceEnv.CLAUDE_CONFIG_DIR || join(sourceEnv.HOME || homedir(), '.claude');
  try {
    const value: unknown = JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8'))?.env?.[TOKEN_VARIABLE];
    return typeof value === 'string' && value ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The variables the factory sets for the `claude` executor on top of the allow-list: the login token, taken
 * from the factory's environment or else from the user's settings, and the request to strip credentials from
 * the commands Claude Code starts. Without a token the executor starts without one.
 *
 * The result holds a secret: pass it to the executor process only, never write it to evidence.
 *
 * @example
 * generatePolicy({ ...input, setEnv: claudeExecutorEnv(process.env) });
 */
export function claudeExecutorEnv(sourceEnv: NodeJS.ProcessEnv): Record<string, string> {
  const token = sourceEnv[TOKEN_VARIABLE] || tokenFromSettings(sourceEnv);
  return { CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1', ...(token ? { [TOKEN_VARIABLE]: token } : {}) };
}
