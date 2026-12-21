import { describe, expect, it } from 'vitest';
import { executorChanges, summarizeDiff } from './diff.ts';

describe('summarizeDiff', () => {
  it('counts added and removed lines per file and ignores the --- and +++ headers', () => {
    const diff = [
      'diff --git a/demo/params.ts b/demo/params.ts',
      'index 1..2 100644',
      '--- a/demo/params.ts',
      '+++ b/demo/params.ts',
      '@@ -1,3 +1,4 @@',
      ' keep',
      '-old',
      '+new',
      '+more',
      '\\ No newline at end of file',
      'diff --git a/src/a.ts b/src/a.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/src/a.ts',
      '@@ -0,0 +1,2 @@',
      '+x',
      '+-- not a header',
      '',
    ].join('\n');
    expect(summarizeDiff(diff)).toEqual([
      { path: 'demo/params.ts', binary: false, added: 2, removed: 1 },
      { path: 'src/a.ts', binary: false, added: 2, removed: 0 },
    ]);
  });

  it('lists a binary change without counts', () => {
    const diff = 'diff --git a/logo.png b/logo.png\nnew file mode 100644\nBinary files /dev/null and b/logo.png differ\n';
    expect(summarizeDiff(diff)).toEqual([{ path: 'logo.png', binary: true }]);
    const patch = 'diff --git a/x.bin b/x.bin\nGIT binary patch\nliteral 4\nLcmZQz+++\n\nliteral 0\n';
    expect(summarizeDiff(patch)).toEqual([{ path: 'x.bin', binary: true }]);
  });

  it('lists a pure rename with its previous name and without counts, and a rename with edits with counts', () => {
    const rename = 'diff --git a/old.ts b/new.ts\nsimilarity index 100%\nrename from old.ts\nrename to new.ts\n';
    expect(summarizeDiff(rename)).toEqual([{ path: 'new.ts', renamedFrom: 'old.ts', binary: false }]);
    const edited = 'diff --git a/a.ts b/b.ts\nsimilarity index 80%\nrename from a.ts\nrename to b.ts\n--- a/a.ts\n+++ b/b.ts\n@@ -1 +1 @@\n-1\n+2\n';
    expect(summarizeDiff(edited)).toEqual([{ path: 'b.ts', renamedFrom: 'a.ts', binary: false, added: 1, removed: 1 }]);
  });

  it('gives an empty list for an empty diff', () => {
    expect(summarizeDiff('')).toEqual([]);
  });
});

describe('executorChanges', () => {
  const removed = (path: string) => `diff --git a/${path} b/${path}\ndeleted file mode 100644\n--- a/${path}\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n`;
  const changed = 'diff --git a/demo/params.ts b/demo/params.ts\n--- a/demo/params.ts\n+++ b/demo/params.ts\n@@ -1 +1 @@\n-a\n+b\n';

  it('drops removed checker files and lists only demo/params.ts', () => {
    const diff = removed('checker/run.mjs') + removed('checker/lib/main.mjs') + changed;
    expect(summarizeDiff(diff)).toHaveLength(3); // the full diff keeps every path
    expect(executorChanges(summarizeDiff(diff)).map((f) => f.path)).toEqual(['demo/params.ts']);
  });

  it('gives an empty list when only checker files differ, and does not match a similar folder name', () => {
    expect(executorChanges(summarizeDiff(removed('checker/run.mjs')))).toEqual([]);
    expect(executorChanges(summarizeDiff(removed('checker-notes/a.md'))).map((f) => f.path)).toEqual(['checker-notes/a.md']);
  });
});
