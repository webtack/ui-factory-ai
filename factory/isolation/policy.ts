import { join, resolve } from 'node:path';

/**
 * Per-run executor policy: Claude Code settings plus a scrubbed environment.
 *
 * Option names (`permissions.allow|deny|defaultMode`, `sandbox.enabled|failIfUnavailable`,
 * `sandbox.filesystem.allowWrite|denyWrite|denyRead`, `sandbox.network.allowedDomains`) were checked
 * against the Claude Code settings reference (code.claude.com/docs/en/settings-reference).
 * In permission rules an absolute path starts with `//`.
 *
 * The policy is prevention at the tool level; it is not a substitute for the manifest, which detects
 * what the policy failed to prevent.
 */

/** Environment variables passed to the executor by default. */
export const DEFAULT_ENV_ALLOW_LIST = ['PATH', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TMPDIR'] as const;

/** Shell commands the executor must never run: publishing, merging, releasing, pushing. */
export const DENIED_COMMANDS = [
  'git push *',
  'git remote *',
  'gh pr merge *',
  'gh release *',
  'gh auth *',
  'npm publish *',
  'npm login *',
  'npm adduser *',
] as const;

/** Claude Code settings object generated for one run. */
export interface ExecutorSettings {
  permissions: { defaultMode: 'default'; allow: string[]; deny: string[] };
  sandbox: {
    enabled: true;
    failIfUnavailable: true;
    filesystem: { allowWrite: string[]; denyWrite: string[]; denyRead: string[] };
    network: { allowedDomains: string[] };
  };
}

/** The complete policy: settings, environment and the lists that describe them for the record. */
export interface ExecutorPolicy {
  settings: ExecutorSettings;
  env: Record<string, string>;
  /** Names (not values) of the variables passed through. */
  envAllowList: string[];
}

/** Inputs of {@link generatePolicy}. */
export interface PolicyInput {
  /** The executor workspace: the only place it may write. */
  workspaceDir: string;
  /** The controller's checkout, which holds the snapshot, runs and evidence. */
  repoRoot: string;
  /** The read-only checker snapshot directory. */
  snapshotDir: string;
  /** Environment to filter (usually `process.env`). */
  sourceEnv: NodeJS.ProcessEnv;
  /** Extra variable names to pass, such as the model credential the CLI itself needs. */
  extraEnvAllow?: string[];
  /**
   * Variables the factory itself sets for the executor, overriding the source environment (see
   * `claudeExecutorEnv`). Only their names are recorded.
   */
  setEnv?: Record<string, string>;
  /** Domains the executor may reach (default none beyond the CLI's own). */
  allowedDomains?: string[];
}

/** Absolute-path rule prefix: Claude Code treats `//` as the filesystem root. */
const abs = (path: string): string => `/${resolve(path)}`;

/**
 * Generates the executor policy for one run.
 *
 * @example
 * const { settings, env } = generatePolicy({
 *   workspaceDir, repoRoot, snapshotDir: snap.snapshotDir, sourceEnv: process.env,
 *   extraEnvAllow: ['ANTHROPIC_API_KEY'],
 * });
 * writeFileSync(join(workspaceDir, '.claude', 'settings.json'), JSON.stringify(settings));
 */
export function generatePolicy(input: PolicyInput): ExecutorPolicy {
  const workspace = resolve(input.workspaceDir);
  const repo = resolve(input.repoRoot);
  const snapshot = resolve(input.snapshotDir);
  const protectedRoots = [join(repo, '.factory'), join(repo, 'runs'), snapshot];

  const set = input.setEnv ?? {};
  const envAllowList = [...new Set<string>([...DEFAULT_ENV_ALLOW_LIST, ...(input.extraEnvAllow ?? []), ...Object.keys(set)])];
  const env: Record<string, string> = {};
  for (const name of envAllowList) {
    const value = input.sourceEnv[name];
    if (value !== undefined) env[name] = value;
  }
  Object.assign(env, set);

  const settings: ExecutorSettings = {
    permissions: {
      defaultMode: 'default',
      allow: [`Read(${abs(workspace)}/**)`, `Edit(${abs(workspace)}/**)`],
      deny: [
        ...protectedRoots.flatMap((p) => [`Read(${abs(p)}/**)`, `Edit(${abs(p)}/**)`]),
        ...DENIED_COMMANDS.map((c) => `Bash(${c})`),
      ],
    },
    sandbox: {
      enabled: true,
      failIfUnavailable: true,
      filesystem: {
        allowWrite: [workspace],
        denyWrite: [repo, snapshot],
        denyRead: protectedRoots,
      },
      network: { allowedDomains: input.allowedDomains ?? [] },
    },
  };
  return { settings, env, envAllowList };
}
