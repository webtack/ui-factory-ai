// @vitest-environment node
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ProcessTracker } from '../core/process.ts';
import { generatePolicy } from '../isolation/policy.ts';
import { createStreamReader } from './claude-stream.ts';
import { ClaudeExecutor, STREAM_FILE } from './claude.ts';
import type { ExecutorActivity } from './types.ts';

/** A real run of the CLI, reduced to the fields that matter; its workspace is `/workspace`. */
const fixture = readFileSync(fileURLToPath(new URL('./fixtures/claude-stream.jsonl', import.meta.url)), 'utf8');

const read = (lines: string[], workspaceDir = '/workspace') => {
  const activity: ExecutorActivity[] = [];
  const reader = createStreamReader(workspaceDir, (a) => activity.push(a));
  lines.forEach((line) => reader.line(line));
  return { activity, ...reader.summary() };
};
const toolUse = (name: string, input: object): string => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });

describe('Claude Code stream reader', () => {
  const lines = fixture.split('\n').filter(Boolean);

  it('takes the file actions and the reported usage from a real run', () => {
    const result = read(lines);
    expect(result.activity).toEqual([
      { action: 'search', path: null },
      { action: 'search', path: null },
      { action: 'read', path: 'src/button/button.css' },
      { action: 'edit', path: 'src/button/button.css', requested: { old: expect.any(String), new: expect.any(String) } },
    ]);
    expect(result.usage).toEqual({ status: 'reported', costUsd: 0.0219299, tokens: { input: 8, output: 375, cacheRead: 25839, cacheWrite: 3895 } });
    expect(result.answer).toContain('background');
  });

  it('reports unknown, not zero, when there is no usage report', () => {
    expect(read(lines.slice(0, -1)).usage).toEqual({ status: 'unknown' });
    expect(read(['{"type":"result","subtype":"error_during_execution"}'])).toMatchObject({ usage: { status: 'unknown' }, answer: 'result: error_during_execution' });
  });

  it('ignores broken and unknown lines and goes on', () => {
    const result = read(['{"type":"assist', 'null', '42', '{"type":"assistant"}', toolUse('toString', {}), ...lines]);
    expect(result.activity).toHaveLength(4);
    expect(result.usage.status).toBe('reported');
  });

  it('passes the requested change of an edit and a write, and nothing for a read or a search', () => {
    const result = read([
      toolUse('Edit', { file_path: '/workspace/a', old_string: 'x', new_string: 'y' }),
      toolUse('Write', { file_path: '/workspace/b', content: 'z' }),
      toolUse('Read', { file_path: '/workspace/a', content: 'no' }),
      toolUse('Edit', { file_path: '/etc/passwd', old_string: 'root', new_string: 'me' }),
    ]);
    expect(result.activity.map((a) => a.requested)).toEqual([{ old: 'x', new: 'y' }, { old: null, new: 'z' }, undefined, undefined]);
  });

  it('passes the last message before an edit as its remark, and ignores blank blocks', () => {
    const say = (...content: object[]): string => JSON.stringify({ type: 'assistant', message: { content } });
    const edit = toolUse('Edit', { file_path: '/workspace/a', old_string: 'x', new_string: 'y' });
    const remarks = (lines: string[]) => read(lines).activity.map((a) => a.requested?.remark);

    expect(remarks([say({ type: 'thinking', thinking: 'Recolor it.' }), edit, say({ type: 'text', text: '  ' }), say({ type: 'thinking', thinking: '' }), edit]))
      .toEqual(['Recolor it.', 'Recolor it.']);
    expect(remarks([say({ type: 'text', text: 'First.' }), edit, say({ type: 'text', text: 'Second.' }), edit])).toEqual(['First.', 'Second.']);
    expect(read([edit]).activity[0].requested).toEqual({ old: 'x', new: 'y' });
  });

  it('drops a path outside the workspace and keeps the action', () => {
    const result = read([toolUse('Read', { file_path: '/etc/passwd' }), toolUse('Write', { file_path: '../x' }), toolUse('Grep', { path: '/workspace', pattern: 'secret' })]);
    expect(result.activity).toEqual([{ action: 'read', path: null }, { action: 'edit', path: null }, { action: 'search', path: '.' }]);
  });
});

describe('ClaudeExecutor output files', () => {
  it('keeps the raw stream apart from the readable log', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'factory-claude-'));
    writeFileSync(join(dir, 'stream.jsonl'), fixture);
    const bin = join(dir, 'fake-claude');
    writeFileSync(bin, `#!/bin/sh\necho warning >&2\n/bin/cat '${join(dir, 'stream.jsonl')}'\n`);
    chmodSync(bin, 0o755);
    const policy = generatePolicy({ workspaceDir: dir, repoRoot: '/repo', snapshotDir: '/repo/snap', sourceEnv: { PATH: process.env.PATH } });
    const logFile = join(dir, 'executor.log');
    const activity: ExecutorActivity[] = [];

    const result = await new ClaudeExecutor({ bin, policy, settingsFile: join(dir, 'settings.json') }).run({
      attempt: 1, workspaceDir: dir, task: 't', taskFile: join(dir, 'task.md'), feedback: null, feedbackFile: null,
      logFile, processes: new ProcessTracker(), budgetUsd: 1, onActivity: (a) => activity.push(a),
    });

    expect(result).toMatchObject({ exitCode: 0, spawnError: null, usage: { status: 'reported' } });
    expect(activity).toHaveLength(4);
    expect(readFileSync(join(dir, STREAM_FILE), 'utf8')).toBe(fixture);
    const log = readFileSync(logFile, 'utf8');
    expect(log).toContain('warning');
    expect(log).toContain('I changed');
    expect(log).not.toContain('tool_use');
    rmSync(dir, { recursive: true, force: true });
  });
});
