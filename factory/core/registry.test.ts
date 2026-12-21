// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureRepo } from '../isolation/fixture.ts';
import { buttonComponent } from './testButton.ts';
import { assertSupportedComponent, describeParams, effectiveParams, resolveDemoParams, validateCardParams, ComponentError, listComponentsAtHead, listComponentsInDir, parseComponent } from './registry.ts';

const checks = "export const CHECKS = [{ id: 'one', title: 'Does one thing', async run() {} }];";
const shared = "export const BUILD_CHECK = { id: 'build', title: 'It builds' };\nexport const SHARED = [{ id: 'a11y-scan', title: 'No violations', async run() {} }];";
const CHECKS_OF_ALPHA = [
  { id: 'build', title: 'It builds' },
  { id: 'one', title: 'Does one thing' },
  { id: 'a11y-scan', title: 'No violations' },
];
const meta = (id: string) => JSON.stringify({ id, label: `Label ${id}`, source: `src/${id}.tsx` });
const NO_PARAMS = { params: {}, palettes: {}, sizes: [] };
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('parseComponent', () => {
  it('supports a valid folder', () => {
    expect(parseComponent('alpha', meta('alpha'), checks, shared)).toEqual({ id: 'alpha', label: 'Label alpha', source: 'src/alpha.tsx', declaration: NO_PARAMS, checks: CHECKS_OF_ALPHA });
  });
  it.each([
    ['no component.json', null, checks],
    ['no checks.mjs', meta('alpha'), null],
    ['a check whose title is not a plain string', meta('alpha'), "export const CHECKS = [{ id: 'one', title: `T ${x}`, async run() {} }];"],
    ['a check with no title next to its id', meta('alpha'), "export const CHECKS = [{ id: 'one', async run() {}, title: 'T' }];"],
    ['a check with an empty title', meta('alpha'), "export const CHECKS = [{ id: 'one', title: '', async run() {} }];"],
    ['one readable and one unreadable check', meta('alpha'), "export const CHECKS = [{ id: 'one', title: 'T' }, { id: 'two', title: name }];"],
    ['no check defined', meta('alpha'), 'export const CHECKS = [];'],
    ['invalid JSON', '{ nope', checks],
    ['id differs from the folder', meta('beta'), checks],
    ['empty label', JSON.stringify({ id: 'alpha', label: ' ' }), checks],
  ])('does not support a folder with %s', (_name, metaJson, source) => {
    expect(parseComponent('alpha', metaJson, source, shared)).toBeNull();
  });
  it('does not support a component whose declaration has no source path', () => {
    expect(parseComponent('alpha', JSON.stringify({ id: 'alpha', label: 'L' }), checks, shared)).toBeNull();
    expect(parseComponent('alpha', JSON.stringify({ id: 'alpha', label: 'L', source: ' ' }), checks, shared)).toBeNull();
  });
  it('rejects an id that is not a plain folder name', () => {
    expect(parseComponent('../x', meta('../x'), checks, shared)).toBeNull();
  });
  it('does not support a component when the shared checks cannot be read', () => {
    expect(parseComponent('alpha', meta('alpha'), checks, null)).toBeNull();
    expect(parseComponent('alpha', meta('alpha'), checks, 'export const BUILD_CHECK = { id: "build", title: oops };')).toBeNull();
  });
  it('accepts double-quoted titles', () => {
    expect(parseComponent('alpha', meta('alpha'), `export const CHECKS = [{ id: 'one', title: "Doesn't fail", async run() {} }];`, shared)?.checks[1]).toEqual({ id: 'one', title: "Doesn't fail" });
  });
});

describe('listing', () => {
  it('reads a checker directory, skipping unsupported folders', () => {
    const checker = mkdtempSync(join(tmpdir(), 'registry-'));
    dirs.push(checker);
    mkdirSync(join(checker, 'lib'), { recursive: true });
    writeFileSync(join(checker, 'lib', 'checks.mjs'), shared);
    for (const [id, files] of Object.entries({ alpha: [meta('alpha'), checks], empty: [meta('empty'), 'export const CHECKS = [];'] })) {
      mkdirSync(join(checker, 'components', id), { recursive: true });
      writeFileSync(join(checker, 'components', id, 'component.json'), files[0]);
      writeFileSync(join(checker, 'components', id, 'checks.mjs'), files[1]);
    }
    expect(listComponentsInDir(checker)).toEqual([{ id: 'alpha', label: 'Label alpha', source: 'src/alpha.tsx', declaration: NO_PARAMS, checks: CHECKS_OF_ALPHA }]);
  });

  it('reads the committed checker at HEAD, ignoring uncommitted changes', () => {
    const repo = createFixtureRepo();
    dirs.push(repo.dir);
    expect(listComponentsAtHead(repo.dir)).toEqual([buttonComponent()]);
    expect(listComponentsAtHead(repo.dir)[0].label).toBe('Button');
    expect(listComponentsAtHead(repo.dir)[0].source).toBe('src/button/Button.tsx');
    expect(listComponentsAtHead(repo.dir)[0].checks[0]).toEqual({ id: 'build', title: expect.any(String) });
    // An uncommitted component is not listed; a committed one is.
    mkdirSync(join(repo.dir, 'checker', 'components', 'extra'));
    writeFileSync(join(repo.dir, 'checker', 'components', 'extra', 'component.json'), meta('extra'));
    writeFileSync(join(repo.dir, 'checker', 'components', 'extra', 'checks.mjs'), checks);
    expect(listComponentsAtHead(repo.dir).map((c) => c.id)).toEqual(['button']);
    execFileSync('git', ['add', '-A'], { cwd: repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'extra'], { cwd: repo.dir });
    expect(listComponentsAtHead(repo.dir).map((c) => c.id)).toEqual(['button', 'extra']);
  });

  it('lists a check added to the button folder once it is committed, with no other file edited', () => {
    const repo = createFixtureRepo();
    dirs.push(repo.dir);
    const file = join(repo.dir, 'checker', 'components', 'button', 'checks.mjs');
    const source = readFileSync(file, 'utf8');
    writeFileSync(file, source.replace("export const CHECKS = [", "export const CHECKS = [\n  { id: 'extra-check', title: 'An extra thing is verified', async run() {} },"));
    expect(listComponentsAtHead(repo.dir)[0].checks.map((c) => c.id)).not.toContain('extra-check');
    execFileSync('git', ['add', '-A'], { cwd: repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'add check'], { cwd: repo.dir });
    const listed = listComponentsAtHead(repo.dir)[0].checks;
    expect(listed).toContainEqual({ id: 'extra-check', title: 'An extra thing is verified' });
    expect(listed[0].id).toBe('build');
  });

  it('lists nothing when the checker has no components folder', () => {
    const empty = mkdtempSync(join(tmpdir(), 'registry-'));
    dirs.push(empty);
    expect(listComponentsInDir(empty)).toEqual([]);
  });
});

describe('check list guard', () => {
  it('lists exactly the check ids a real checker report for button contains, in order', () => {
    const out = mkdtempSync(join(tmpdir(), 'registry-report-'));
    dirs.push(out);
    // A missing target ends the run as an environment error before any browser starts, and the report
    // still lists every check of the component (as not-run), so this needs no build and no browser.
    const result = spawnSync('node', ['checker/run.mjs', '--component', 'button', '--target', join(out, 'missing'), '--out', out], { cwd: join(import.meta.dirname, '..', '..'), encoding: 'utf8' });
    expect(result.status).toBe(2);
    const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) as { checks: { id: string }[] };
    expect(buttonComponent().checks.map((c) => c.id)).toEqual(report.checks.map((c) => c.id));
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
    const plain = { id: 'plain', label: 'Plain', source: 'src/plain.tsx', declaration: { params: {}, palettes: {}, sizes: [] }, checks: [] };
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
    expect(resolveDemoParams({}, { id: 'plain', label: 'Plain', source: 'src/plain.tsx', declaration: { params: {}, palettes: {}, sizes: [] }, checks: [] })).toEqual({});
  });
});
