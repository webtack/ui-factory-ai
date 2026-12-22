// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProcessTracker } from './process.ts';

describe('ProcessTracker', () => {
  it('logs output and reports the exit code', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'factory-proc-'));
    const result = await new ProcessTracker().run({ command: 'sh', args: ['-c', 'echo hi; exit 3'], cwd: dir, env: { PATH: process.env.PATH ?? '' }, logFile: join(dir, 'out.log') });
    expect(result).toMatchObject({ exitCode: 3, spawnError: null });
    expect(readFileSync(join(dir, 'out.log'), 'utf8')).toBe('hi\n');
    rmSync(dir, { recursive: true, force: true });
  });

  it('hands stdout to the line callback and keeps only stderr in the log', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'factory-proc-'));
    const lines: string[] = [];
    await new ProcessTracker().run({
      command: 'sh', args: ['-c', 'printf "one\\ntw"; sleep 0.1; printf "o\\nlast"; echo oops >&2'], cwd: dir,
      env: { PATH: process.env.PATH ?? '' }, logFile: join(dir, 'err.log'), onStdoutLine: (line) => lines.push(line),
    });
    expect(lines).toEqual(['one', 'two', 'last']);
    expect(readFileSync(join(dir, 'err.log'), 'utf8')).toBe('oops\n');
    rmSync(dir, { recursive: true, force: true });
  });

  it('reports a missing executable as a spawn error', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'factory-proc-'));
    const result = await new ProcessTracker().run({ command: 'no-such-binary-xyz', args: [], cwd: dir, env: {}, logFile: join(dir, 'o.log') });
    expect(result.spawnError).toMatch(/ENOENT/);
    rmSync(dir, { recursive: true, force: true });
  });

  it('stopAll ends the whole process group, children included', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'factory-proc-'));
    const tracker = new ProcessTracker();
    const running = tracker.run({ command: 'sh', args: ['-c', 'sleep 30 & wait'], cwd: dir, env: { PATH: process.env.PATH ?? '' }, logFile: join(dir, 'o.log') });
    await new Promise((r) => setTimeout(r, 300));
    const started = Date.now();
    tracker.stopAll();
    const result = await running;
    expect(Date.now() - started).toBeLessThan(5000);
    expect(result.signal).toBe('SIGTERM');
    rmSync(dir, { recursive: true, force: true });
  });
});
