// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureRepo } from '../isolation/fixture.ts';
import { buttonComponent } from './testButton.ts';
import { assertSupportedComponent, ComponentError, listComponentsAtHead, listComponentsInDir, parseComponent } from './registry.ts';

const checks = "export const CHECKS = [{ id: 'one', title: 'Does one thing', async run() {} }];";
const shared = "export const BUILD_CHECK = { id: 'build', title: 'It builds' };\nexport const SHARED = [{ id: 'a11y-scan', title: 'No violations', async run() {} }];";
const CHECKS_OF_ALPHA = [
  { id: 'build', title: 'It builds', file: 'checker/lib/server.mjs' },
  { id: 'one', title: 'Does one thing', file: 'checker/components/alpha/checks.mjs' },
  { id: 'a11y-scan', title: 'No violations', file: 'checker/lib/checks.mjs' },
];
const meta = (id: string) => JSON.stringify({ id, label: `Label ${id}`, source: `src/${id}.tsx` });
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('parseComponent', () => {
  it('supports a valid folder', () => {
    expect(parseComponent('alpha', meta('alpha'), checks, shared)).toEqual({ id: 'alpha', label: 'Label alpha', source: 'src/alpha.tsx', checks: CHECKS_OF_ALPHA });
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
    expect(parseComponent('alpha', meta('alpha'), `export const CHECKS = [{ id: 'one', title: "Doesn't fail", async run() {} }];`, shared)?.checks[1]).toMatchObject({ id: 'one', title: "Doesn't fail" });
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
    expect(listComponentsInDir(checker)).toEqual([{ id: 'alpha', label: 'Label alpha', source: 'src/alpha.tsx', checks: CHECKS_OF_ALPHA }]);
  });

  it('reads the committed checker at HEAD, ignoring uncommitted changes', () => {
    const repo = createFixtureRepo();
    dirs.push(repo.dir);
    expect(listComponentsAtHead(repo.dir)).toEqual([buttonComponent()]);
    expect(listComponentsAtHead(repo.dir)[0].label).toBe('Button');
    expect(listComponentsAtHead(repo.dir)[0].source).toBe('src/button/Button.tsx');
    expect(listComponentsAtHead(repo.dir)[0].checks[0]).toEqual({ id: 'build', title: expect.any(String), file: 'checker/lib/server.mjs' });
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
    expect(listed).toContainEqual({ id: 'extra-check', title: 'An extra thing is verified', file: 'checker/components/button/checks.mjs' });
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
