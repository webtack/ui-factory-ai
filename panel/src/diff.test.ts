import { describe, expect, it } from 'vitest';
import { summarizeDiff } from './diff.ts';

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
