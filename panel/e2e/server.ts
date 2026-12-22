/**
 * End-to-end harness: a real controller (API, panel, preview server) over a throw-away git repo,
 * with a scripted executor that changes a file (so it may take an instruction) and a scripted checker that rejects attempt 1 and passes attempt 2.
 * It never calls a model and never starts a browser of its own. Run by Playwright's `webServer`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApi, listen } from '../../factory/api.ts';
import { loadConfig } from '../../factory/config.ts';
import type { CheckerRunner } from '../../factory/core/checker.ts';
import { FactoryController } from '../../factory/controller.ts';
import { StubExecutor } from '../../factory/executors/stub.ts';
import { createFixtureRepo } from '../../factory/isolation/fixture.ts';
import { createSnapshot } from '../../factory/isolation/snapshot.ts';
import { createPreviewServer } from '../../factory/preview-server.ts';

const port = Number(process.env.E2E_PORT ?? 4187);
const previewPort = Number(process.env.E2E_PREVIEW_PORT ?? 4188);
const stateFile = process.env.E2E_STATE;
if (!stateFile) throw new Error('E2E_STATE (path of the state file) is required');

const repo = createFixtureRepo();
const snapshot = createSnapshot({ repoRoot: repo.dir, sha: repo.sha });
const runsDir = mkdtempSync(join(tmpdir(), 'panel-e2e-runs-'));
const config = loadConfig({ budgetUsd: 3, repoRoot: repo.dir, runsDir, port, previewPort });

let checks = 0;
const checker: CheckerRunner = async ({ workspaceDir, reportDir }) => {
  checks++;
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workspaceDir, encoding: 'utf8' }).trim();
  const passed = checks >= 2;
  const report = {
    verdict: passed ? ('passed' as const) : ('failed' as const),
    exitCode: passed ? (0 as const) : (1 as const),
    commit: { sha, dirty: false },
    command: 'scripted checker',
    checks: [
      { id: 'build', status: 'passed', reason: null },
      { id: 'focus-reachable', status: passed ? 'passed' : 'failed', reason: passed ? null : 'The button was not reached with Tab' },
      { id: 'a11y-scan', status: 'passed', reason: null },
    ],
  };
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(join(reportDir, 'report.json'), JSON.stringify(report));
  writeFileSync(join(reportDir, 'report.md'), `# Report\n\nverdict: ${report.verdict}\n`);
  mkdirSync(join(workspaceDir, 'dist'), { recursive: true });
  writeFileSync(join(workspaceDir, 'dist', 'index.html'), `<!doctype html><title>demo</title><button>Save (attempt ${checks})</button>`);
  return { exitCode: report.exitCode, command: report.command, reportDir, report, stopped: false };
};

const controller = new FactoryController(config, {
  checker,
  executorFor: () => new StubExecutor((input) => writeFileSync(join(input.workspaceDir, 'src/button/note.txt'), `attempt ${input.attempt}\n`)),
  executorSetup: { name: 'scripted', followsInstructions: true },
});
await listen(createApi(controller, config), config);
await new Promise<void>((resolve) => createPreviewServer(controller, config).listen(previewPort, config.host, resolve));
writeFileSync(stateFile, JSON.stringify({ digest: snapshot.manifest.rootHash, runsDir }));
console.log(`panel e2e harness: http://127.0.0.1:${port}`);
