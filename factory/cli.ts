import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createApi, listen } from './api.ts';
import { createPreviewServer } from './preview-server.ts';
import { loadConfig, type FactoryConfig } from './config.ts';
import { FactoryController } from './controller.ts';
import { parseCard } from './core/card.ts';
import { generatePolicy } from './isolation/policy.ts';
import { PlannerError, type Generate } from './planner.ts';

const USAGE = `Usage:
  factory run --order <text> [--component <id>] [--checker-digest <hash>] --budget <usd> [--card <file.json>] [--yes] [options]
      Create a run, show the card, ask for approval (or --yes), execute, check, and print the result.
  factory decide <run-id> accept|decline [options]
      Record the human decision on a run whose checks passed.
  factory status <run-id> [options]
  factory serve --budget <usd> [options]
      Start the local API on 127.0.0.1 (default port 4177).

Options:
  --executor stub|claude   Executor (default stub: no model call).
  --max-fix <n>            Fix attempts after the first failed check (default 2).
  --repo <dir>             Checkout to run from (default .).
  --runs <dir>             Evidence directory (default runs).
  --port <n>               API port (serve).
  --preview-port <n>       Preview server port (serve, default 4178).
  --component <id>         Component to build (default button); must be supported by the checker
                           and, with --card, equal the card's component.
  --card <file>            Hand-written card JSON; skips the planner.
  --yes                    Approve the shown card without asking. It never accepts the result.

Exit codes of "run": 0 checks passed, awaiting human decision; 1 any other final status; 2 refused or usage error.
`;

/** Builds the planner's text generator from `claude -p` (read-only, plan permission mode, budget-limited). */
function claudeGenerator(config: FactoryConfig): Generate {
  return async (prompt) => {
    const env = generatePolicy({ workspaceDir: config.repoRoot, repoRoot: config.repoRoot, snapshotDir: config.repoRoot, sourceEnv: process.env, extraEnvAllow: config.executorEnvAllow }).env;
    return execFileSync(config.claudeBin, ['-p', prompt, '--permission-mode', 'plan', '--max-budget-usd', String(config.budgetUsd / 10), '--no-session-persistence'], {
      env, encoding: 'utf8', cwd: config.repoRoot, maxBuffer: 16 * 1024 * 1024,
    });
  };
}

/**
 * CLI entry point (`npm run factory -- <command>`).
 *
 * @example
 * npm run factory -- run --order "A Save button" --component button --card card.json --budget 5 --yes   # digest computed from HEAD; add --checker-digest <hash> to pin one
 */
async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  let parsed;
  try {
    parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        order: { type: 'string' }, 'checker-digest': { type: 'string' }, budget: { type: 'string' },
        card: { type: 'string' }, component: { type: 'string' }, yes: { type: 'boolean', default: false }, executor: { type: 'string' },
        'max-fix': { type: 'string' }, repo: { type: 'string' }, runs: { type: 'string' }, port: { type: 'string' }, 'preview-port': { type: 'string' },
      },
    });
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${USAGE}`);
    return 2;
  }
  const { values, positionals } = parsed;
  if (!['run', 'decide', 'status', 'serve'].includes(command ?? '')) {
    console.error(USAGE);
    return 2;
  }
  let config: FactoryConfig;
  try {
    // Only commands that start work need a real budget; reading and deciding never spend anything.
    const budget = values.budget ?? process.env.FACTORY_BUDGET_USD ?? (command === 'decide' || command === 'status' ? '1' : undefined);
    config = loadConfig({
      budgetUsd: budget === undefined ? undefined : Number(budget),
      executor: values.executor,
      maxFixAttempts: values['max-fix'] === undefined ? undefined : Number(values['max-fix']),
      repoRoot: values.repo,
      runsDir: values.runs,
      port: values.port === undefined ? undefined : Number(values.port),
      previewPort: values['preview-port'] === undefined ? undefined : Number(values['preview-port']),
    });
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  const controller = new FactoryController(config, { generate: claudeGenerator(config) });

  try {
    if (command === 'serve') {
      const port = await listen(createApi(controller, config), config);
      await new Promise<void>((resolve, reject) => {
        const preview = createPreviewServer(controller, config);
        preview.once('error', reject);
        preview.listen(config.previewPort, config.host, resolve);
      });
      console.log(`factory API and panel listening on http://${config.host}:${port} (preview on port ${config.previewPort})`);
      return await new Promise<number>(() => {});
    }
    if (command === 'status') {
      const run = controller.store.read(positionals[0] ?? '');
      console.log(`${run.id}: ${run.status}\nattempts: ${run.attempts.map((a) => `${a.number}=${a.verdict}`).join(', ') || 'none'}`);
      return 0;
    }
    if (command === 'decide') {
      const [id, decision] = positionals;
      if (!id || (decision !== 'accept' && decision !== 'decline')) {
        console.error(USAGE);
        return 2;
      }
      console.log(`${id}: ${controller.decide(id, decision).status}`);
      return 0;
    }

    // run
    if (!values.order) {
      console.error('--order is required.\n\n' + USAGE);
      return 2;
    }
    const card = values.card ? parseCard(JSON.parse(readFileSync(values.card, 'utf8'))) : undefined;
    const run = await controller.createRun({ order: values.order, card, component: values.component, checkerDigest: values['checker-digest'] });
    controller.submit(run.id);
    console.log(`run ${run.id}\ncard (${run.cardHash}):\n${JSON.stringify(run.card, null, 2)}`);
    let approve = values.yes;
    if (!approve) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      approve = /^y(es)?$/i.test((await rl.question('Approve this card version? [y/N] ')).trim());
      rl.close();
    }
    if (!approve) {
      console.log('Not approved; the run stays "awaiting-approval".');
      return 2;
    }
    controller.approve(run.id, run.cardHash);
    const finished = await controller.start(run.id);
    for (const a of finished.attempts) console.log(`attempt ${a.number}: ${a.verdict} sha=${a.sha?.slice(0, 12) ?? '-'}`);
    console.log(`status: ${finished.status}\nevidence: ${controller.store.dir(run.id)}`);
    if (finished.status === 'passed-awaiting-human') {
      console.log(`Checks passed; NOT accepted. Decide: npm run factory -- decide ${run.id} accept|decline`);
      return 0;
    }
    return 1;
  } catch (error) {
    console.error(error instanceof PlannerError ? `${error.message}\nRaw planner output:\n${error.raw}\nWrite the card by hand and pass --card.` : (error as Error).message);
    return 2;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  process.exit(await main(process.argv.slice(2)));
}
