import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createApi, listen } from './api.ts';
import { createPreviewServer } from './preview-server.ts';
import { loadConfig, type FactoryConfig } from './config.ts';
import { FactoryController } from './controller.ts';
import { parseCard } from './core/card.ts';

const USAGE = `Usage:
  factory run [--component <id>] [--params <json>] [--checker-digest <hash>] --budget <usd> [--yes] [options]
      Create a run from a component and its params, show the card, ask for approval (or --yes), execute, check, and print the result.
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
  --component <id>         Component to build (default button); must be supported by the checker.
  --params <json>          Params of the component as a JSON object, e.g. '{"text":"Pay","size":"xl"}';
                           omitted params take the component's defaults.
  --yes                    Approve the shown card without asking. It never accepts the result.

Exit codes of "run": 0 checks passed, awaiting human decision; 1 any other final status; 2 refused or usage error.
`;

/**
 * Reads the `--params` option.
 *
 * @returns `undefined` when the option is absent, the params object, or `null` when the value is not a JSON
 * object of text values or names a field that is not a param of a card (for example `requirements`).
 * @example
 * readParams('{"text":"Pay"}'); // { text: 'Pay' }
 */
function readParams(value: string | undefined): Record<string, string> | undefined | null {
  if (value === undefined) return undefined;
  try {
    return parseCard({ params: JSON.parse(value) }).params ?? null;
  } catch {
    return null;
  }
}

/**
 * CLI entry point (`npm run factory -- <command>`).
 *
 * @example
 * npm run factory -- run --component button --params '{"text":"Pay"}' --budget 5 --yes   # digest computed from HEAD; add --checker-digest <hash> to pin one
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
        component: { type: 'string' }, params: { type: 'string' }, yes: { type: 'boolean', default: false }, executor: { type: 'string' },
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
  const controller = new FactoryController(config);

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
    const params = readParams(values.params);
    if (params === null) {
      console.error('--params must be a JSON object of text values, e.g. \'{"text":"Pay"}\'.\n\n' + USAGE);
      return 2;
    }
    const run = await controller.createRun({ component: values.component, params, checkerDigest: values['checker-digest'] });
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
    console.error((error as Error).message);
    return 2;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  process.exit(await main(process.argv.slice(2)));
}
