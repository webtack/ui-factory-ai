// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exportEvidence, replaceLocalPaths } from './export.ts';

describe('replaceLocalPaths', () => {
  const paths = [{ path: '/home/me', placeholder: '<home>' }, { path: '/home/me/ui', placeholder: '<repo>' }, { path: '/tmp', placeholder: '<tmp>' }];

  it('replaces the longest root first', () => {
    expect(replaceLocalPaths('/home/me/ui/runs /home/me/x "/tmp/a" at /home/me/ui.', paths)).toBe('<repo>/runs <home>/x "<tmp>/a" at <repo>.');
  });
  it('leaves a longer name that only starts like a root', () => {
    expect(replaceLocalPaths('/tmpfiles /home/mega /tmp-x /tmp.d', paths)).toBe('/tmpfiles /home/mega /tmp-x /tmp.d');
  });
});

describe('exportEvidence', () => {
  let repo: string;
  let run: string;
  const put = (file: string, content: string | Buffer): void => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'export-test-'));
    run = join(repo, 'runs', 'run-1');
    put(join(run, 'run.json'), `{"dir":"${repo}/runs","real":"${realpathSync(repo)}","ws":"${tmpdir()}/ws","home":"${homedir()}/.npm"}`);
    put(join(run, 'attempts/1/checker.log'), `ran in ${repo}\n`);
    put(join(run, 'attempts/1/preview/index.html'), 'build');
    put(join(run, 'component/preview'), 'a component file, not a build');
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('copies the run without previews and local paths, and keeps the run as it was', () => {
    const before = readFileSync(join(run, 'run.json'), 'utf8');
    const target = exportEvidence(repo, run);
    expect(target).toBe(join(repo, 'evidence'));
    expect(readFileSync(join(target, 'run.json'), 'utf8')).toBe('{"dir":"<repo>/runs","real":"<repo>","ws":"<tmp>/ws","home":"<home>/.npm"}');
    expect(readFileSync(join(target, 'attempts/1/checker.log'), 'utf8')).toBe('ran in <repo>\n');
    expect(existsSync(join(target, 'attempts/1/preview'))).toBe(false);
    expect(existsSync(join(target, 'component/preview'))).toBe(true);
    expect(readFileSync(join(run, 'run.json'), 'utf8')).toBe(before);
  });

  it('replaces local paths in the requested edit records', () => {
    put(join(run, 'attempts/1/edits.jsonl'), `${JSON.stringify({ edit: 1, path: 'a', old: null, new: `see ${repo}/x`, cut: false })}\n`);
    const text = readFileSync(join(exportEvidence(repo, run), 'attempts/1/edits.jsonl'), 'utf8');
    expect(JSON.parse(text).new).toBe('see <repo>/x');
  });

  it('keeps bytes that are not text', () => {
    const bytes = Buffer.from([0xff, 0x00, 0xc3, 0x28]);
    put(join(run, 'blob.bin'), bytes);
    expect(readFileSync(join(exportEvidence(repo, run), 'blob.bin'))).toEqual(bytes);
  });

  it('removes the files of an earlier record', () => {
    put(join(repo, 'evidence/old.txt'), 'old');
    exportEvidence(repo, run);
    expect(existsSync(join(repo, 'evidence/old.txt'))).toBe(false);
  });

  it('leaves the earlier record when the export fails', () => {
    put(join(repo, 'evidence/old.txt'), 'old');
    expect(() => exportEvidence(repo, join(repo, 'runs', 'missing'))).toThrow();
    expect(readFileSync(join(repo, 'evidence/old.txt'), 'utf8')).toBe('old');
  });
});
