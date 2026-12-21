import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProcessTracker } from '../core/process.ts';
import { StubExecutor } from './stub.ts';
import type { ExecutorInput } from './types.ts';

const realParams = readFileSync(join(import.meta.dirname, '..', '..', 'demo', 'params.ts'), 'utf8');
const ordered = { text: "Pay 'now'", background: '#b00020', color: '#ffd60a', size: 'small' };

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'stub-'));
  mkdirSync(join(dir, 'demo'));
  writeFileSync(join(dir, 'demo', 'params.ts'), realParams);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function input(params: Record<string, string>): ExecutorInput {
  return {
    attempt: 1, workspaceDir: dir, task: '', taskFile: join(dir, 'task.md'), params, feedback: null, feedbackFile: null,
    logFile: join(dir, 'executor.log'), processes: new ProcessTracker(), budgetUsd: 1,
  };
}
const file = (): string => readFileSync(join(dir, 'demo', 'params.ts'), 'utf8');

describe('stub executor params', () => {
  it('writes the ordered params into DEFAULT_PARAMS', async () => {
    expect(await new StubExecutor().run(input(ordered))).toEqual({ exitCode: 0, spawnError: null });
    expect(file()).toContain("export const DEFAULT_PARAMS: DemoParams = { text: 'Pay \\'now\\'', background: '#b00020', color: '#ffd60a', size: 'small' };");
  });

  it('leaves the file untouched without params and for params equal to the defaults', async () => {
    await new StubExecutor().run(input({}));
    expect(file()).toBe(realParams);
    await new StubExecutor().run(input({ text: 'Зберегти', background: '#1d3557', color: '#ffffff', size: 'normal' }));
    expect(file()).toBe(realParams);
  });

  it('runs the script after the params, so it can overwrite the result', async () => {
    const stub = new StubExecutor((i) => writeFileSync(join(i.workspaceDir, 'demo', 'params.ts'), realParams));
    await stub.run(input(ordered));
    expect(file()).toBe(realParams);
  });

  it('returns spawnError when the file or the declaration is missing', async () => {
    writeFileSync(join(dir, 'demo', 'params.ts'), 'export const OTHER = 1;\n');
    expect((await new StubExecutor().run(input(ordered))).spawnError).toContain('DEFAULT_PARAMS declaration not found');
    rmSync(join(dir, 'demo', 'params.ts'));
    expect((await new StubExecutor().run(input(ordered))).spawnError).toContain('not found in the workspace');
  });
});
