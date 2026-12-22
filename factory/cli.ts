import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createApi, listen } from './api.ts';
import { createPreviewServer } from './preview-server.ts';
import { loadConfig, type FactoryConfig } from './config.ts';
import { FactoryController } from './controller.ts';
import { parseCard } from './core/card.ts';

const USAGE = `Usage:
  factory run [--component <id>] [--instruction <text>] [--checker-digest <hash>] [--budget <usd>] [--yes] [options]
      Create a run from a component and an instruction, show the card, ask for approval (or --yes), execute, check, and print the result.
  factory decide <run-id> accept|decline [options]
      Record the human decision on a run whose checks passed.
  factory status <run-id> [options]
  factory serve [--budget <usd>] [options]
      Build the panel, then start the local API and the panel on 127.0.0.1 (default port 4177).

Options:
  --executor stub|claude   Executor (default stub: no model call, so it takes no instruction).
  --budget <usd>           Spending limit of one run (or FACTORY_BUDGET_USD). Required with --executor claude
                           only; the stub spends nothing and ignores it.
  --max-fix <n>            Fix attempts after the first failed check (default 2).
  --time-limit <seconds>   Wall-clock limit of one run, all attempts together (default 600). When it expires,
                           the running processes are ended and the run is handed to a human.
  --repo <dir>             Checkout to run from (default .).
  --runs <dir>             Evidence directory (default runs).
  --port <n>               API port (serve).
  --preview-port <n>       Preview server port (serve, default 4178).
  --seed-defect            (run, serve) Inject the defective component of the branch demo/defect in every attempt,
                           so that all are rejected and the run goes to a human. Stub executor only.
  --component <id>         Component to build (default button); must be supported by the checker.
  --instruction <text>     What the executor should do, at most 2000 characters, e.g. 'Label it Pay'.
                           Needs --executor claude. No check verifies it; you do, before accepting.
  --yes                    Approve the shown card without asking. It never accepts the result.

Exit codes of "run": 0 checks passed, awaiting human decision; 1 any other final status; 2 refused or usage error.
`;

/**
 * Builds the web panel into `panel/dist`, so that `serve` never serves a missing or stale build.
 * It builds the panel of this checkout (the one `createApi` serves), whatever `--repo` points to.
 *
 * @returns `false` when the build failed; npm and Vite have already printed the reason.
 */
function buildPanel(): boolean {
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  return spawnSync('npm run build -w panel', { cwd, shell: true, stdio: 'inherit' }).status === 0;
}

/**
 * CLI entry point (`npm run factory -- <command>`).
 *
 * @example
 * npm run factory -- run --component button --instruction 'Label it Pay' --executor claude --budget 5 --yes   # digest computed from HEAD; add --checker-digest <hash> to pin one
 */
async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  let parsed;
  try {
    parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        'checker-digest': { type: 'string' }, budget: { type: 'string' },
        component: { type: 'string' }, instruction: { type: 'string' }, yes: { type: 'boolean', default: false }, 'seed-defect': { type: 'boolean', default: false }, executor: { type: 'string' },
        'max-fix': { type: 'string' }, 'time-limit': { type: 'string' }, repo: { type: 'string' }, runs: { type: 'string' }, port: { type: 'string' }, 'preview-port': { type: 'string' },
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
  let controller: FactoryController;
  try {
    // Only work with the claude executor needs a real budget (loadConfig ignores it for the stub); reading
    // and deciding never spend anything, so they get a placeholder.
    const budget = values.budget ?? process.env.FACTORY_BUDGET_USD ?? (command === 'decide' || command === 'status' ? '1' : undefined);
    config = loadConfig({
      budgetUsd: budget === undefined ? undefined : Number(budget),
      executor: values.executor,
      // Reading and deciding inject nothing.
      seedDefect: (command === 'run' || command === 'serve') && values['seed-defect'],
      maxFixAttempts: values['max-fix'] === undefined ? undefined : Number(values['max-fix']),
      timeLimitSeconds: values['time-limit'] === undefined ? undefined : Number(values['time-limit']),
      repoRoot: values.repo,
      runsDir: values.runs,
      port: values.port === undefined ? undefined : Number(values.port),
      previewPort: values['preview-port'] === undefined ? undefined : Number(values['preview-port']),
    });
    // In seeded defect mode this refuses a missing branch, before any run is created.
    controller = new FactoryController(config);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  const { seededDefect } = controller.executorSetup;
  if (seededDefect) console.log(`Seeded defect mode: every attempt gets the defective component from ${seededDefect.ref} (${seededDefect.sha.slice(0, 12)}). It is injected on purpose and is not an agent mistake.`);

  try {
    if (command === 'serve') {
      if (!buildPanel()) {
        console.error('The panel build failed; the server was not started.');
        return 2;
      }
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
      console.log(`${run.id}: ${run.status}\nattempts: ${run.attempts.map((a) => `${a.number}=${a.verdict ?? 'not checked'}`).join(', ') || 'none'}`);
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
    const run = await controller.createRun({ component: values.component, instruction: values.instruction, checkerDigest: values['checker-digest'] });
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
    for (const a of finished.attempts) console.log(`attempt ${a.number}: ${a.verdict ?? 'not checked'} sha=${a.sha?.slice(0, 12) ?? '-'}`);
    if (finished.note) console.log(finished.note);
    console.log(`status: ${finished.status}\nevidence: ${controller.store.dir(run.id)}`);
    if (finished.status === 'passed-awaiting-human') {
      if (finished.card.instruction) console.log('The instruction was not checked by any automated check; verify it yourself before accepting.');
      console.log(`Checks passed; NOT accepted. Decide: npm run factory -- decide ${run.id} accept|decline`);
      return 0;
    }
    return 1;
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  process.exit(await main(process.argv.slice(2)));
}
