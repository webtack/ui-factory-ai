import { resolve } from 'node:path';
import { z } from 'zod';

/**
 * Controller configuration.
 *
 * A run is bounded only by `maxFixAttempts` and `budgetUsd`; there is deliberately no wall-clock limit
 * (owner decision, see the `factory-run-control` spec). `budgetUsd` has no default: a run without a
 * budget is refused.
 */
const ConfigSchema = z.object({
  /** Spending limit for one run, in US dollars. Required, must be positive. */
  budgetUsd: z.number({ error: 'budgetUsd is required: a run cannot start without a budget limit' }).positive(),
  /** Fix attempts allowed after the first failed check (initial attempt + this many fixes). */
  maxFixAttempts: z.number().int().min(0).default(2),
  /** `stub` is deterministic and calls no model; `claude` runs `claude -p`. */
  executor: z.enum(['stub', 'claude']).default('stub'),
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
});

/** Validated configuration with defaults and absolute paths applied. */
export type FactoryConfig = z.infer<typeof ConfigSchema>;

/** Hosts that count as loopback. */
const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * Validates raw configuration and resolves paths.
 *
 * @throws {Error} when `budgetUsd` is missing or invalid, or `host` is not a loopback address.
 * @example
 * const config = loadConfig({ budgetUsd: 5 });
 * config.maxFixAttempts; // 2
 */
export function loadConfig(raw: unknown): FactoryConfig {
  const parsed = ConfigSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    throw new Error(`Invalid factory configuration: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'config'}: ${i.message}`).join('; ')}`);
  }
  const config = parsed.data;
  if (!LOOPBACK.has(config.host)) throw new Error(`Invalid factory configuration: host must be a loopback address, got "${config.host}"`);
  const repoRoot = resolve(config.repoRoot);
  return { ...config, repoRoot, runsDir: resolve(repoRoot, config.runsDir) };
}
