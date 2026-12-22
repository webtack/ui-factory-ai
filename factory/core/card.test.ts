// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hashCard, MAX_INSTRUCTION, parseCard, readStoredCard, renderTask } from './card.ts';
import { buttonComponent } from './testButton.ts';

const base = { component: 'button' };

describe('card shape', () => {
  it('is a component and an optional instruction, the component defaulting to button', () => {
    expect(parseCard({ component: 'button', instruction: 'Label it Pay' })).toEqual({ component: 'button', instruction: 'Label it Pay' });
    expect(parseCard({})).toEqual({ component: 'button' });
  });

  it('trims the instruction and treats a blank one as absent', () => {
    expect(parseCard({ instruction: '  Label it Pay \n' })).toEqual({ component: 'button', instruction: 'Label it Pay' });
    expect(parseCard({ instruction: '   ' })).toStrictEqual({ component: 'button' });
    expect(hashCard(parseCard({ instruction: ' ' }))).toBe(hashCard(parseCard(base)));
  });

  it('accepts 2000 characters and rejects 2001, naming the field', () => {
    expect(parseCard({ instruction: 'x'.repeat(MAX_INSTRUCTION) }).instruction).toHaveLength(2000);
    expect(() => parseCard({ instruction: 'x'.repeat(2001) })).toThrow(/Invalid requirement card: instruction:/);
  });

  it.each(['title', 'requirements', 'notes', 'params'])('rejects the removed field %s by name', (field) => {
    expect(() => parseCard({ ...base, [field]: field === 'requirements' ? ['x'] : 'x' })).toThrow(new RegExp(`Invalid requirement card.*"${field}"`));
  });

  it('reads a card stored before the change, ignoring the removed fields', () => {
    const legacy = { title: 'Save', component: 'Save button', requirements: ['Is a native button'], notes: 'n', params: { text: 'Pay' } };
    expect(readStoredCard(legacy)).toStrictEqual({ component: 'button' });
  });

  it('changes the hash when the instruction changes', () => {
    expect(hashCard(parseCard({ instruction: 'a' }))).not.toBe(hashCard(parseCard({ instruction: 'b' })));
    expect(hashCard(parseCard({ instruction: 'a' }))).not.toBe(hashCard(parseCard(base)));
  });
});

describe('renderTask', () => {
  it('states the instruction unchanged and that the checks still apply', () => {
    const instruction = 'Label it Pay and make it red.\nKeep the "focus" outline.';
    const task = renderTask(parseCard({ ...base, instruction }), buttonComponent());
    expect(task).toContain(`Instruction:\n\n${instruction}\n`);
    expect(task).toContain('The checks below apply whatever the instruction says.');
  });

  it('has no instruction section for a card without one', () => {
    expect(renderTask(parseCard(base), buttonComponent())).not.toContain('Instruction');
  });

  it('names the component and lists every check with its id and title, without prose requirements', () => {
    const button = buttonComponent();
    const task = renderTask(parseCard(base), button);
    expect(task).toContain('# Button');
    expect(task).toContain('Component: button');
    expect(task).toContain('Checks that will verify the result:');
    for (const check of button.checks) expect(task).toContain(`- ${check.id}: ${check.title}`);
    expect(task).not.toMatch(/Requirements:|Notes:/);
  });

  it('lists exactly the check ids a real checker run reports', () => {
    const out = mkdtempSync(join(tmpdir(), 'task-report-'));
    try {
      // A missing target ends the run as an environment error before any browser starts; the report still
      // lists every check of the component.
      const result = spawnSync('node', ['checker/run.mjs', '--component', 'button', '--target', join(out, 'missing'), '--out', out], { cwd: join(import.meta.dirname, '..', '..'), encoding: 'utf8' });
      expect(result.status).toBe(2);
      const reported = (JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) as { checks: { id: string }[] }).checks.map((c) => c.id);
      const listed = [...renderTask(parseCard(base), buttonComponent()).matchAll(/^- ([a-z0-9-]+): /gm)].map((m) => m[1]).filter((id) => reported.includes(id));
      expect(listed).toEqual(reported);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
