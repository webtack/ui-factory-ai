import { resolve } from 'node:path';
import { z } from 'zod';

/**
 * Controller configuration.
 *
 * A run is bounded by `maxFixAttempts`, `timeLimitSeconds` and, with the `claude` executor, `budgetUsd`
 * (see the `factory-run-control` spec). With `claude` `budgetUsd` has no default: a run without a budget is refused. The `stub` executor spends nothing, so
 * its budget is always `0`.
 */
const ConfigSchema = z.object({
  /** Spending limit for one run, in US dollars. Required and positive for `claude`; `0` for `stub`. */
  budgetUsd: z.number({ error: 'budgetUsd is required: the claude executor cannot run without a budget limit' }).min(0),
  /** Fix attempts allowed after the first failed check (initial attempt + this many fixes). */
  maxFixAttempts: z.number().int().min(0).default(2),
  /**
   * Wall-clock limit of one run in seconds, all attempts together; 10 minutes by default. The upper bound is
   * the longest delay a Node.js timer accepts; a longer one would expire at once.
   */
  timeLimitSeconds: z.number().positive().max(2_147_483).default(600),
  /** `stub` is deterministic and calls no model; `claude` runs `claude -p`. */
  executor: z.enum(['stub', 'claude']).default('stub'),
  /**
   * Seeded defect mode (`--seed-defect`): the stub applies the defective component of `demo/defect` in every
   * attempt and never fixes it, so the checker rejects them all. `stub` only.
   */
  seedDefect: z.boolean().default(false),
  /** Checkout the runs are created from. */
  repoRoot: z.string().default('.'),
  /** Directory for run evidence (git-ignored). */
  runsDir: z.string().default('runs'),
  /** API bind address. Anything but loopback is refused. */
  host: z.string().default('127.0.0.1'),
  port: z.number().int().min(0).max(65535).default(4177),
  /** Port of the read-only preview server (the panel embeds it in a sandboxed iframe). */
  previewPort: z.number().int().min(0).max(65535).default(4178),
  /** Claude Code executable. */
  claudeBin: z.string().default('claude'),
  /** Extra environment variable names passed to the executor (for example the model credential). */
  executorEnvAllow: z.array(z.string()).default([]),
}).superRefine((config, context) => {
  if (config.executor === 'claude' && config.budgetUsd === 0) {
    context.addIssue({ code: 'custom', path: ['budgetUsd'], message: 'must be greater than 0 with the claude executor' });
  }
});

/** Validated configuration with defaults and absolute paths applied. */
export type FactoryConfig = z.infer<typeof ConfigSchema>;

/** Hosts that count as loopback. */
const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * With the `stub` executor (also the default) replaces any supplied budget, even an invalid one, with `0`
 * before validation.
 */
function ignoreStubBudget(raw: unknown): unknown {
  const input = (raw ?? {}) as { executor?: unknown };
  return typeof input === 'object' && (input.executor ?? 'stub') === 'stub' ? { ...input, budgetUsd: 0 } : input;
}

/**
 * Validates raw configuration and resolves paths.
 *
 * @throws {Error} when `executor` is `claude` and `budgetUsd` is missing or not positive, when `seedDefect`
 * comes with an executor other than `stub`, when another value is invalid, or when `host` is not a loopback address.
 * @example
 * loadConfig({}).budgetUsd;                                        // 0: the stub spends nothing
 * loadConfig({ executor: 'claude', budgetUsd: 5 }).maxFixAttempts; // 2
 */
export function loadConfig(raw: unknown): FactoryConfig {
  // Checked first, so that the refusal names both options instead of, say, the missing budget of `claude`.
  const asked = (raw ?? {}) as { seedDefect?: unknown; executor?: unknown };
  if (asked.seedDefect === true && (asked.executor ?? 'stub') !== 'stub') {
    throw new Error(`Invalid factory configuration: --seed-defect works with the stub executor only, not --executor ${String(asked.executor)}`);
  }
  const parsed = ConfigSchema.safeParse(ignoreStubBudget(raw));
  if (!parsed.success) {
    throw new Error(`Invalid factory configuration: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'config'}: ${i.message}`).join('; ')}`);
  }
  const config = parsed.data;
  if (!LOOPBACK.has(config.host)) throw new Error(`Invalid factory configuration: host must be a loopback address, got "${config.host}"`);
  const repoRoot = resolve(config.repoRoot);
  return { ...config, repoRoot, runsDir: resolve(repoRoot, config.runsDir) };
}
