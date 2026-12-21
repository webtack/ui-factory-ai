// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureRepo } from '../isolation/fixture.ts';
import { buttonComponent } from './testButton.ts';
import { assertSupportedComponent, describeParams, effectiveParams, resolveDemoParams, validateCardParams, ComponentError, listComponentsAtHead, listComponentsInDir, parseComponent } from './registry.ts';

const checks = "export const CHECKS = [{ id: 'one', title: 't', async run() {} }];";
const meta = (id: string) => JSON.stringify({ id, label: `Label ${id}` });
const NO_PARAMS = { params: {}, palettes: {}, sizes: [] };
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('parseComponent', () => {
  it('supports a valid folder', () => {
    expect(parseComponent('alpha', meta('alpha'), checks)).toEqual({ id: 'alpha', label: 'Label alpha', declaration: NO_PARAMS });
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
    expect(listComponentsInDir(checker)).toEqual([{ id: 'alpha', label: 'Label alpha', declaration: NO_PARAMS }]);
  });

  it('reads the committed checker at HEAD, ignoring uncommitted changes', () => {
    const repo = createFixtureRepo();
    dirs.push(repo.dir);
    expect(listComponentsAtHead(repo.dir)).toEqual([buttonComponent()]);
    expect(listComponentsAtHead(repo.dir)[0].label).toBe('Button');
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
    const supported = [buttonComponent()];
    expect(assertSupportedComponent('button', supported)).toEqual(supported[0]);
    expect(() => assertSupportedComponent('modal', supported)).toThrow(ComponentError);
    expect(() => assertSupportedComponent('modal', supported)).toThrow('Unsupported component "modal". Supported components: button.');
  });
});

describe('component parameters', () => {
  const button = buttonComponent();

  it('declares text, two palette colours and sizes with defaults', () => {
    const { params, palettes, sizes } = button.declaration;
    expect(Object.keys(params)).toEqual(['text', 'background', 'color', 'size']);
    expect(palettes.colors.map((c) => c.id)).toEqual(['white', 'navy', 'red', 'yellow']);
    expect(sizes.map((z) => z.id)).toEqual(['small', 'normal', 'xl']);
    expect(effectiveParams(undefined, button)).toEqual({ text: 'Зберегти', background: 'navy', color: 'white', size: 'normal' });
  });

  it('accepts valid, partial and missing params', () => {
    expect(() => validateCardParams({ text: 'Pay', background: 'navy', color: 'white', size: 'xl' }, button)).not.toThrow();
    expect(() => validateCardParams({ text: 'Pay' }, button)).not.toThrow();
    expect(() => validateCardParams(undefined, button)).not.toThrow();
    expect(effectiveParams({ size: 'xl' }, button)).toEqual({ text: 'Зберегти', background: 'navy', color: 'white', size: 'xl' });
  });

  it.each([
    [{ background: 'hotpink' }, 'background: "hotpink" is not allowed; use one of: white, navy, red, yellow'],
    [{ size: 'huge' }, 'size: "huge" is not allowed; use one of: small, normal, xl'],
    [{ text: '' }, 'text: must be text of 1 to 40 characters'],
    [{ text: 'x'.repeat(41) }, 'text: must be text of 1 to 40 characters'],
    [{ icon: 'star' }, 'icon: unknown parameter'],
  ])('rejects %j naming the parameter and the allowed values', (params, message) => {
    expect(() => validateCardParams(params, button)).toThrow(ComponentError);
    expect(() => validateCardParams(params, button)).toThrow(message);
  });

  it('describes the effective params by name and concrete value', () => {
    expect(describeParams({ text: 'Pay', size: 'xl' }, button)).toEqual([
      '- Text: "Pay"',
      '- Background colour: navy (#1d3557)',
      '- Text colour: white (#ffffff)',
      '- Size: xl (font size 24px)',
    ]);
  });

  it('a component without parameters takes no params', () => {
    const plain = { id: 'plain', label: 'Plain', declaration: { params: {}, palettes: {}, sizes: [] } };
    expect(() => validateCardParams(undefined, plain)).not.toThrow();
    expect(() => validateCardParams({ text: 'x' }, plain)).toThrow('has no parameters');
    expect(describeParams(undefined, plain)).toEqual([]);
  });

  it('resolves palette ids to CSS colours, keeps the size id and takes defaults for omitted params', () => {
    expect(resolveDemoParams({ text: 'Pay', background: 'red', color: 'yellow', size: 'small' }, button)).toEqual({ text: 'Pay', background: '#b00020', color: '#ffd60a', size: 'small' });
    expect(resolveDemoParams({ background: 'red' }, button)).toEqual({ text: 'Зберегти', background: '#b00020', color: '#ffffff', size: 'normal' });
    expect(resolveDemoParams(undefined, button)).toEqual({ text: 'Зберегти', background: '#1d3557', color: '#ffffff', size: 'normal' });
  });

  it('gives an empty object for a component without params', () => {
    expect(resolveDemoParams({}, { id: 'plain', label: 'Plain', declaration: { params: {}, palettes: {}, sizes: [] } })).toEqual({});
  });
});
