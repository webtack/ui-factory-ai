// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureRepo } from '../isolation/fixture.ts';
import { buttonComponent } from './testButton.ts';
import { assertSupportedComponent, ComponentError, listComponentsAtHead, listComponentsInDir, parseComponent } from './registry.ts';

/** The source of a check file; `title` is written as given, quotes included. */
const checkFile = (id: string, title = `'Title of ${id}'`) => `export default {\n  id: '${id}',\n  title: ${title},\n  async run() {},\n};\n`;
/** A list module that imports the check files of `ids` and lists them in `array`. */
const list = (array: string, ids: string[]) =>
  `${ids.map((id, i) => `import c${i} from './checks/${id}.mjs';\n`).join('')}export const ${array} = [${ids.map((_, i) => `c${i}`).join(', ')}];\n`;

/** The files of a supported component `alpha` and of the shared checks. */
const FILES: Record<string, string> = {
  'checker/lib/checks.mjs': list('SHARED_BROWSER_CHECKS', ['a11y-scan']),
  'checker/lib/checks/build.mjs': "export default {\n  id: 'build',\n  title: 'It builds',\n};\n",
  'checker/lib/checks/a11y-scan.mjs': checkFile('a11y-scan', "'No violations'"),
  'checker/components/alpha/checks.mjs': list('CHECKS', ['one']),
  'checker/components/alpha/checks/one.mjs': checkFile('one', "'Does one thing'"),
};
const CHECKS_OF_ALPHA = [
  { id: 'build', title: 'It builds', file: 'checker/lib/checks/build.mjs' },
  { id: 'one', title: 'Does one thing', file: 'checker/components/alpha/checks/one.mjs' },
  { id: 'a11y-scan', title: 'No violations', file: 'checker/lib/checks/a11y-scan.mjs' },
];
const meta = (id: string) => JSON.stringify({ id, label: `Label ${id}`, source: `src/${id}.tsx` });
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const LIST = 'checker/components/alpha/checks.mjs';
const ONE = 'checker/components/alpha/checks/one.mjs';
const META = 'checker/components/alpha/component.json';

/** Parses `alpha` from {@link FILES} with some files replaced or, with `null`, removed. */
const parse = (changes: Record<string, string | null> = {}, folder = 'alpha') => {
  const files: Record<string, string | null> = { ...FILES, [META]: meta('alpha'), ...changes };
  return parseComponent(folder, (path) => files[path] ?? null);
};

describe('parseComponent', () => {
  it('supports a valid folder', () => {
    expect(parse()).toEqual({ id: 'alpha', label: 'Label alpha', source: 'src/alpha.tsx', checks: CHECKS_OF_ALPHA });
  });
  it.each<[string, Record<string, string | null>]>([
    ['no component.json', { [META]: null }],
    ['no checks.mjs', { [LIST]: null }],
    ['a listed check file that is missing', { [ONE]: null }],
    ['a check file that defines another id', { [ONE]: checkFile('two') }],
    ['a check file with two definitions', { [ONE]: checkFile('one') + checkFile('two') }],
    ['a name in the list with no import', { [LIST]: list('CHECKS', ['one']).replace('[c0]', '[c0, other]') }],
    ['a check defined in the list itself', { [LIST]: "export const CHECKS = [{ id: 'one', title: 'T' }];" }],
    ['a check whose title is not a plain string', { [ONE]: checkFile('one', '`T ${x}`') }],
    ['a check with an empty title', { [ONE]: checkFile('one', "''") }],
    ['no check listed', { [LIST]: 'export const CHECKS = [];' }],
    ['invalid JSON', { [META]: '{ nope' }],
    ['id differs from the folder', { [META]: meta('beta') }],
    ['empty label', { [META]: JSON.stringify({ id: 'alpha', label: ' ' }) }],
  ])('does not support a folder with %s', (_name, changes) => {
    expect(parse(changes)).toBeNull();
  });
  it('does not support a component whose declaration has no source path', () => {
    expect(parse({ [META]: JSON.stringify({ id: 'alpha', label: 'L' }) })).toBeNull();
    expect(parse({ [META]: JSON.stringify({ id: 'alpha', label: 'L', source: ' ' }) })).toBeNull();
  });
  it('rejects an id that is not a plain folder name', () => {
    expect(parse({}, '../x')).toBeNull();
  });
  it('does not support a component when a shared check cannot be read', () => {
    expect(parse({ 'checker/lib/checks.mjs': null })).toBeNull();
    expect(parse({ 'checker/lib/checks/build.mjs': null })).toBeNull();
    expect(parse({ 'checker/lib/checks/a11y-scan.mjs': null })).toBeNull();
  });
  it('accepts double-quoted titles', () => {
    expect(parse({ [ONE]: checkFile('one', `"Doesn't fail"`) })?.checks[1]).toMatchObject({ id: 'one', title: "Doesn't fail" });
  });
});

/** Writes `files` (repository paths) below `root`. */
const writeAll = (root: string, files: Record<string, string>) => {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
};

describe('listing', () => {
  it('reads a checker directory, skipping unsupported folders', () => {
    const root = mkdtempSync(join(tmpdir(), 'registry-'));
    dirs.push(root);
    writeAll(root, {
      ...FILES,
      [META]: meta('alpha'),
      'checker/components/empty/component.json': meta('empty'),
      'checker/components/empty/checks.mjs': 'export const CHECKS = [];',
    });
    expect(listComponentsInDir(join(root, 'checker'))).toEqual([{ id: 'alpha', label: 'Label alpha', source: 'src/alpha.tsx', checks: CHECKS_OF_ALPHA }]);
  });

  it('reads the committed checker at HEAD, ignoring uncommitted changes', () => {
    const repo = createFixtureRepo();
    dirs.push(repo.dir);
    expect(listComponentsAtHead(repo.dir)).toEqual([buttonComponent()]);
    expect(listComponentsAtHead(repo.dir)[0].label).toBe('Button');
    expect(listComponentsAtHead(repo.dir)[0].source).toBe('src/button/Button.tsx');
    expect(listComponentsAtHead(repo.dir)[0].checks[0]).toEqual({ id: 'build', title: expect.any(String), file: 'checker/lib/checks/build.mjs' });
    // An uncommitted component is not listed; a committed one is.
    writeAll(repo.dir, {
      'checker/components/extra/component.json': meta('extra'),
      'checker/components/extra/checks.mjs': list('CHECKS', ['one']),
      'checker/components/extra/checks/one.mjs': checkFile('one'),
    });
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
    writeAll(repo.dir, { 'checker/components/button/checks/extra-check.mjs': checkFile('extra-check', "'An extra thing is verified'") });
    writeFileSync(file, `import extraCheck from './checks/extra-check.mjs';\n${source.replace('export const CHECKS = [', 'export const CHECKS = [\n  extraCheck,')}`);
    expect(listComponentsAtHead(repo.dir)[0].checks.map((c) => c.id)).not.toContain('extra-check');
    execFileSync('git', ['add', '-A'], { cwd: repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'add check'], { cwd: repo.dir });
    const listed = listComponentsAtHead(repo.dir)[0].checks;
    expect(listed).toContainEqual({ id: 'extra-check', title: 'An extra thing is verified', file: 'checker/components/button/checks/extra-check.mjs' });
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
