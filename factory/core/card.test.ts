// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hashCard, parseCard, readStoredCard, renderTask } from './card.ts';
import { buttonComponent } from './testButton.ts';

const base = { component: 'button' };

describe('card shape', () => {
  it('is a component and its params, the component defaulting to button', () => {
    expect(parseCard({ component: 'button', params: { text: 'Pay' } })).toEqual({ component: 'button', params: { text: 'Pay' } });
    expect(parseCard({})).toEqual({ component: 'button' });
  });

  it.each(['title', 'requirements', 'notes'])('rejects the removed field %s by name', (field) => {
    expect(() => parseCard({ ...base, [field]: field === 'requirements' ? ['x'] : 'x' })).toThrow(new RegExp(`Invalid requirement card.*"${field}"`));
  });

  it('reads a card stored before the change as a component and params, ignoring the removed fields', () => {
    const legacy = { title: 'Save', component: 'Save button', requirements: ['Is a native button'], notes: 'n', params: { text: 'Pay' } };
    expect(readStoredCard(legacy)).toEqual({ component: 'button', params: { text: 'Pay' } });
  });
});

describe('card params', () => {
  it('leaves the hash of a card without params unchanged and changes it when params change', () => {
    const plain = parseCard(base);
    expect(parseCard({ ...base, params: undefined })).toEqual(plain);
    const navy = parseCard({ ...base, params: { background: 'navy' } });
    const red = parseCard({ ...base, params: { background: 'red' } });
    expect(hashCard(navy)).not.toBe(hashCard(red));
    expect(hashCard(navy)).not.toBe(hashCard(plain));
  });
});

describe('renderTask', () => {
  it('states the text, both colours and the size by name and value', () => {
    const task = renderTask(parseCard({ ...base, params: { text: 'Pay', background: 'navy', color: 'white', size: 'xl' } }), buttonComponent());
    expect(task).toContain('- Text: "Pay"');
    expect(task).toContain('- Background colour: navy (#1d3557)');
    expect(task).toContain('- Text colour: white (#ffffff)');
    expect(task).toContain('- Size: xl (font size 24px)');
  });

  it('states the defaults for a card without params', () => {
    const task = renderTask(parseCard(base), buttonComponent());
    expect(task).toContain('- Text: "Зберегти"');
    expect(task).toContain('- Background colour: navy (#1d3557)');
    expect(task).toContain('- Size: normal (font size 16px)');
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
