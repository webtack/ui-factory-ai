#!/usr/bin/env node
/**
 * Entry point of the independent acceptance checker.
 *
 * @example
 * node checker/run.mjs --target . --out acceptance-report
 */
import { parseArgs, USAGE } from './lib/args.mjs';

/** Exit code when the checker could not run. */
const EXIT_ENVIRONMENT_ERROR = 2;

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`${error.message}\n\n${USAGE}`);
  process.exit(EXIT_ENVIRONMENT_ERROR);
}

if (options.help) {
  process.stdout.write(USAGE);
  process.exit(0);
}

const { main } = await import('./lib/main.mjs');
process.exit(await main(options, process.argv.slice(2)));
