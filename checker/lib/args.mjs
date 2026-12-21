/**
 * Command-line parsing for the acceptance checker.
 */

/** Usage text printed by `--help` and after an argument error. */
export const USAGE = `Usage: node checker/run.mjs [options]

Builds the target project, serves its static output and runs the independent
acceptance checks in a real Chromium browser.

Options:
  --component <id>      Component whose checks to run (default: button). The
                        component folder is checker/components/<id>/.
  --params <json>       Parameters of the component as a JSON object, for example
                        '{"text":"Pay","background":"navy","color":"white","size":"xl"}'.
                        Only parameters the component declares are accepted; an
                        omitted parameter takes its declared default.
  --target <dir>        Project to verify (default: current directory).
  --dist <dir>          Serve this prebuilt directory and skip the build.
  --out <dir>           Directory for report.json and report.md
                        (default: ./acceptance-report).
  --browser-path <file> Chromium executable to use instead of Playwright's own.
  -h, --help            Show this help.

Exit codes:
  0  every executed check passed
  1  at least one check failed
  2  the checker itself could not run (environment error), for example
     an unknown component or invalid --params
`;

/**
 * Parses command-line arguments.
 *
 * @param {string[]} argv Arguments without the node and script paths.
 * @returns {{help: boolean, component: string, target: string|null, dist: string|null, out: string|null, browserPath: string|null, params: string|null}}
 * @throws {Error} On an unknown option or a missing option value.
 * @example
 * parseArgs(['--component', 'button', '--params', '{"size":"xl"}', '--target', 'app', '--dist', 'app/dist']);
 */
export function parseArgs(argv) {
  const opts = { help: false, component: 'button', target: null, dist: null, out: null, browserPath: null, params: null };
  const valueFlags = { '--component': 'component', '--target': 'target', '--dist': 'dist', '--out': 'out', '--browser-path': 'browserPath', '--params': 'params' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg in valueFlags) {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) throw new Error(`Option ${arg} needs a value`);
      opts[valueFlags[arg]] = value;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}
