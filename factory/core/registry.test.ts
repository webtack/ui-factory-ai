// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureRepo } from '../isolation/fixture.ts';
import { assertSupportedComponent, ComponentError, listComponentsAtHead, listComponentsInDir, parseComponent } from './registry.ts';

const checks = "export const CHECKS = [{ id: 'one', title: 't', async run() {} }];";
const meta = (id: string) => JSON.stringify({ id, label: `Label ${id}` });
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('parseComponent', () => {
  it('supports a valid folder', () => {
    expect(parseComponent('alpha', meta('alpha'), checks)).toEqual({ id: 'alpha', label: 'Label alpha' });
  });
  it.each([
    ['no component.json', null, checks],
    ['no checks.mjs', meta('alpha'), null],
    ['no check defined', meta('alpha'), 'export const CHECKS = [];'],
    ['invalid JSON', '{ nope', checks],
    ['id differs from the folder', meta('beta'), checks],
    ['empty label', JSON.stringify({ id: 'alpha', label: ' ' }), checks],
  ])('does not support a folder with %s', (_name, metaJson, source) => {
    expect(parseComponent('alpha', metaJson, source)).toBeNull();
  });
  it('rejects an id that is not a plain folder name', () => {
    expect(parseComponent('../x', meta('../x'), checks)).toBeNull();
  });
});

describe('listing', () => {
  it('reads a checker directory, skipping unsupported folders', () => {
    const checker = mkdtempSync(join(tmpdir(), 'registry-'));
    dirs.push(checker);
    for (const [id, files] of Object.entries({ alpha: [meta('alpha'), checks], empty: [meta('empty'), 'export const CHECKS = [];'] })) {
      mkdirSync(join(checker, 'components', id), { recursive: true });
      writeFileSync(join(checker, 'components', id, 'component.json'), files[0]);
      writeFileSync(join(checker, 'components', id, 'checks.mjs'), files[1]);
    }
    expect(listComponentsInDir(checker)).toEqual([{ id: 'alpha', label: 'Label alpha' }]);
  });

  it('reads the committed checker at HEAD, ignoring uncommitted changes', () => {
    const repo = createFixtureRepo();
    dirs.push(repo.dir);
    expect(listComponentsAtHead(repo.dir)).toEqual([{ id: 'button', label: 'Save button' }]);
    // An uncommitted component is not listed; a committed one is.
    mkdirSync(join(repo.dir, 'checker', 'components', 'extra'));
    writeFileSync(join(repo.dir, 'checker', 'components', 'extra', 'component.json'), meta('extra'));
    writeFileSync(join(repo.dir, 'checker', 'components', 'extra', 'checks.mjs'), checks);
    expect(listComponentsAtHead(repo.dir).map((c) => c.id)).toEqual(['button']);
    execFileSync('git', ['add', '-A'], { cwd: repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'extra'], { cwd: repo.dir });
    expect(listComponentsAtHead(repo.dir).map((c) => c.id)).toEqual(['button', 'extra']);
  });

  it('lists nothing when the checker has no components folder', () => {
    const empty = mkdtempSync(join(tmpdir(), 'registry-'));
    dirs.push(empty);
    expect(listComponentsInDir(empty)).toEqual([]);
  });
});

describe('assertSupportedComponent', () => {
  it('names the value and the supported ids', () => {
    const supported = [{ id: 'button', label: 'Save button' }];
    expect(assertSupportedComponent('button', supported)).toEqual(supported[0]);
    expect(() => assertSupportedComponent('modal', supported)).toThrow(ComponentError);
    expect(() => assertSupportedComponent('modal', supported)).toThrow('Unsupported component "modal". Supported components: button.');
  });
});
