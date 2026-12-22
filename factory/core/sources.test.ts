// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { locateCheck } from './sources.ts';
import { buttonComponent } from './testButton.ts';

const root = resolve(import.meta.dirname, '..', '..');

describe('locateCheck', () => {
  it.each(buttonComponent().checks.map((c) => [c.id, c.file]))('finds the block of %s in %s', (id, file) => {
    const content = readFileSync(join(root, file), 'utf8');
    const range = locateCheck(content, id);
    expect(range).not.toBeNull();
    const block = content.split('\n').slice(range!.start - 1, range!.end);
    expect(block.join('\n')).toContain(id === 'build' ? 'function runBuild' : `id: '${id}',`);
    // One block only: no other check inside it.
    expect(block.filter((l) => l.trim().startsWith("id: '")).length).toBe(id === 'build' ? 0 : 1);
    expect(block.at(-1)!.trim()).toMatch(/^\}/);
  });

  it('returns no range for a source of another shape', () => {
    expect(locateCheck("const a = { id: 'one' };", 'one')).toBeNull();
  });
});
