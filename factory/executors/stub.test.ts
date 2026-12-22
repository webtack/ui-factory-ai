import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProcessTracker } from '../core/process.ts';
import { StubExecutor } from './stub.ts';
import type { ExecutorInput } from './types.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'stub-'));
  writeFileSync(join(dir, 'label.txt'), 'original');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function input(task: string): ExecutorInput {
  return {
    attempt: 1, workspaceDir: dir, task, taskFile: join(dir, 'task.md'), feedback: null, feedbackFile: null,
    logFile: join(dir, 'executor.log'), processes: new ProcessTracker(), budgetUsd: 1,
  };
}

describe('stub executor', () => {
  it('leaves the workspace unchanged without a script, whatever the task says', async () => {
    expect(await new StubExecutor().run(input('Instruction:\n\nLabel it Pay'))).toEqual({ exitCode: 0, spawnError: null, usage: { status: 'no-model' } });
    expect(readFileSync(join(dir, 'label.txt'), 'utf8')).toBe('original');
    expect(readFileSync(join(dir, 'executor.log'), 'utf8')).toContain('no model is called');
  });

  it('runs the script', async () => {
    await new StubExecutor((i) => writeFileSync(join(i.workspaceDir, 'label.txt'), 'changed')).run(input(''));
    expect(readFileSync(join(dir, 'label.txt'), 'utf8')).toBe('changed');
  });
});
