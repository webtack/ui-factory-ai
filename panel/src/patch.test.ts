import { describe, expect, it } from 'vitest';
import { fileInPatch } from './patch.ts';

const patch = [
  'diff --git a/a.css b/a.css', 'index 1..2 100644', '--- a/a.css', '+++ b/a.css', '@@ -1,2 +1,2 @@', ' .b {', '--- x', '+++ y', '\\ No newline at end of file',
  'diff --git a/i.png b/i.png', 'new file mode 100644', 'Binary files /dev/null and b/i.png differ', '',
].join('\n');

describe('fileInPatch', () => {
  it('reads the lines of the named file, also those that look like headers', () => {
    expect(fileInPatch(patch, 'a.css')).toEqual({ binary: false, lines: [{ mark: ' ', text: '.b {' }, { mark: '-', text: '-- x' }, { mark: '+', text: '++ y' }] });
  });

  it('names a binary file without lines and knows nothing of an unchanged one', () => {
    expect(fileInPatch(patch, 'i.png')).toEqual({ binary: true, lines: [] });
    expect(fileInPatch(patch, 'a.cs')).toBeNull();
  });
});
