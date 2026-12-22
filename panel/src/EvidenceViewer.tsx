import { useEffect, useState } from 'react';

/** Loads one evidence file of an attempt as text. */
export type LoadEvidence = (attempt: number, file: string) => Promise<string>;

/** Props of {@link EvidenceViewer}. */
export interface EvidenceViewerProps {
  attempt: number;
  /** Evidence file name; `diff.patch` is shown with added and removed lines marked. */
  file: string;
  load: LoadEvidence;
  onClose(): void;
}

/** The class of each diff line. File headers come before the first hunk, so their `+++` / `---` are not changes. */
function diffClasses(lines: string[]): string[] {
  let header = true;
  return lines.map((line) => {
    if (line.startsWith('diff --git')) header = true;
    if (line.startsWith('@@')) {
      header = false;
      return 'hunk';
    }
    if (header) return 'meta';
    return line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : '';
  });
}

/** The version the diff of `attempt` is against, in words. */
export function comparedWith(attempt: number): string {
  return attempt === 1 ? 'the version the run started from' : `attempt ${attempt - 1}`;
}

/** What the viewer is showing, in words. */
function title(attempt: number, file: string): string {
  if (file !== 'diff.patch') return `${file} of attempt ${attempt}`;
  return `Code diff of attempt ${attempt}, compared with ${comparedWith(attempt)}`;
}

/**
 * One opened evidence file, loaded when it is opened and shown as plain text (never as HTML). A file that
 * cannot be read shows an error instead of empty content. Give it a `key` per attempt and file.
 *
 * @example
 * <EvidenceViewer key="2/diff.patch" attempt={2} file="diff.patch" load={load} onClose={close} />
 */
export function EvidenceViewer({ attempt, file, load, onClose }: EvidenceViewerProps) {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    load(attempt, file).then((text) => current && setContent(text), (e: Error) => current && setError(e.message));
    return () => { current = false; };
    // `load` is a new function on every render; the file is read once per opening.
  }, [attempt, file]);

  const lines = content?.replace(/\n$/, '').split('\n') ?? [];
  const classes = file === 'diff.patch' ? diffClasses(lines) : [];
  return (
    <section className="viewer" aria-label={title(attempt, file)}>
      <div className="viewer-head">
        <h4>{title(attempt, file)}</h4>
        <button type="button" className="secondary small" onClick={onClose}>Close</button>
      </div>
      {error && <p role="alert" className="error">{file} could not be loaded ({error}).</p>}
      {!error && content === null && <p>Loading…</p>}
      {content !== null && content.trim() === '' && <p>{file === 'diff.patch' ? `Attempt ${attempt} changed nothing.` : 'The file is empty.'}</p>}
      {content !== null && content.trim() !== '' && (
        <pre tabIndex={0}>
          {lines.map((line, i) => <span key={i} className={classes[i] || undefined}>{line + '\n'}</span>)}
        </pre>
      )}
    </section>
  );
}
