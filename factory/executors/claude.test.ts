// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ProcessTracker } from '../core/process.ts';
import { generatePolicy } from '../isolation/policy.ts';
import { buildClaudeCommand, buildPrompt } from './claude.ts';
import type { ExecutorInput } from './types.ts';

const policy = generatePolicy({
  workspaceDir: '/tmp/ws/workspace', repoRoot: '/repo', snapshotDir: '/repo/.factory/snapshots/abc/checker',
  sourceEnv: { PATH: '/usr/bin', HOME: '/home/x', GITHUB_TOKEN: 'secret', ANTHROPIC_API_KEY: 'k' },
  extraEnvAllow: ['ANTHROPIC_API_KEY'],
});
const input: ExecutorInput = {
  attempt: 2, workspaceDir: '/tmp/ws/workspace', task: '# Save', taskFile: '/runs/r/attempts/2/task.md',
  feedback: '- focus-reachable: not reachable', feedbackFile: '/runs/r/attempts/2/feedback.md',
  logFile: '/runs/r/attempts/2/executor.log', processes: new ProcessTracker(), budgetUsd: 2,
};

describe('Claude Code executor dry run (no model is called)', () => {
  const cmd = buildClaudeCommand({ bin: 'claude', policy, settingsFile: '/runs/r/attempts/2/settings.json' }, input);

  it('builds a headless command with the policy settings file and the budget', () => {
    expect(cmd.command).toBe('claude');
    expect(cmd.args[0]).toBe('-p');
    expect(cmd.args).toEqual(expect.arrayContaining(['--settings', '/runs/r/attempts/2/settings.json', '--max-budget-usd', '2', '--no-session-persistence', '--output-format', 'stream-json', '--verbose']));
  });

  it('can read and edit files only: no shell, no MCP server, nobody to answer a prompt', () => {
    const value = (flag: string) => cmd.args[cmd.args.indexOf(flag) + 1];
    expect(value('--tools')).toBe('Read,Edit,Write,Glob,Grep');
    expect(value('--permission-mode')).toBe('acceptEdits');
    expect(value('--permission-prompts')).toBe('none');
    expect(cmd.args).toContain('--strict-mcp-config');
    expect(cmd.args).not.toContain('--mcp-config');
  });

  it('uses only the scrubbed environment plus the contract variables', () => {
    expect(cmd.env).toEqual({
      PATH: '/usr/bin', ANTHROPIC_API_KEY: 'k',
      FACTORY_WORKSPACE: '/tmp/ws/workspace',
      FACTORY_TASK_FILE: '/runs/r/attempts/2/task.md',
      FACTORY_PREVIOUS_REPORT: '/runs/r/attempts/2/feedback.md',
    });
    expect(cmd.env.GITHUB_TOKEN).toBeUndefined();
    expect(cmd.env.HOME).toBeUndefined();
  });

  it('carries the sandbox policy: workspace-only writes, checker and runs unreadable, no publishing', () => {
    expect(policy.settings.sandbox).toMatchObject({ enabled: true, failIfUnavailable: true });
    expect(policy.settings.sandbox.filesystem.allowWrite).toEqual(['/tmp/ws/workspace']);
    expect(policy.settings.sandbox.filesystem.denyRead).toEqual(expect.arrayContaining(['/repo/runs', '/repo/.factory']));
    expect(policy.settings.permissions.deny).toEqual(expect.arrayContaining(['Bash(git push *)', 'Bash(npm publish *)']));
  });

  it('puts failing check ids in the prompt on a fix attempt and nothing about the checker', () => {
    const prompt = buildPrompt(input);
    expect(prompt).toContain('fix attempt 2');
    expect(prompt).toContain('focus-reachable: not reachable');
    expect(prompt).not.toMatch(/run\.mjs|snapshot/);
  });
});
