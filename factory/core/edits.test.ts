// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendEdit, EDIT_LIMIT_BYTES, readEdit, REMARK_LIMIT_BYTES } from './edits.ts';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'factory-edits-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('requested edit records', () => {
  it('keeps short content whole and finds a record by its number', () => {
    appendEdit(dir, 1, 'a.css', { old: 'blue', new: 'red' });
    appendEdit(dir, 2, 'b.css', { old: null, new: 'x' });
    expect(readEdit(dir, 1)).toEqual({ edit: 1, path: 'a.css', old: 'blue', new: 'red', cut: false });
    expect(readEdit(dir, 2)).toMatchObject({ old: null, cut: false });
    expect(readEdit(dir, 3)).toBeNull();
  });

  it('keeps a remark, cut on its own without taking room from the content', () => {
    appendEdit(dir, 1, 'a', { old: 'blue', new: 'red', remark: 'Recolor it.' });
    expect(readEdit(dir, 1)).toMatchObject({ remark: 'Recolor it.', remarkCut: false, cut: false });

    appendEdit(dir, 2, 'a', { old: null, new: 'x'.repeat(EDIT_LIMIT_BYTES), remark: 'я'.repeat(REMARK_LIMIT_BYTES) });
    const long = readEdit(dir, 2)!;
    expect(long).toMatchObject({ cut: false, remarkCut: true });
    expect(long.new.length).toBe(EDIT_LIMIT_BYTES);
    expect(Buffer.byteLength(long.remark!)).toBeLessThanOrEqual(REMARK_LIMIT_BYTES);
    expect(long.remark).toMatch(/^я+$/);
  });

  it('cuts long content at a character boundary and marks it', () => {
    appendEdit(dir, 1, 'a', { old: null, new: 'я'.repeat(EDIT_LIMIT_BYTES) });
    const whole = readEdit(dir, 1)!;
    expect(whole.cut).toBe(true);
    expect(Buffer.byteLength(whole.new)).toBeLessThanOrEqual(EDIT_LIMIT_BYTES);
    expect(whole.new).toMatch(/^я+$/);

    appendEdit(dir, 2, 'a', { old: 'o'.repeat(EDIT_LIMIT_BYTES), new: 'short' });
    const both = readEdit(dir, 2)!;
    expect(both).toMatchObject({ new: 'short', cut: true });
    expect(both.old!.length).toBe(EDIT_LIMIT_BYTES - 'short'.length);
  });
});
