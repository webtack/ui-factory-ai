import { diffLines } from 'diff';
import { useEffect, useRef, useState } from 'react';
import type { RequestedEdit, Source } from './api.ts';
import type { LoadEvidence } from './EvidenceViewer.tsx';
import { highlight, type Token } from './highlight.ts';

/** What the drawer shows: a check's file, the executor adapter of an attempt, or a requested edit. */
export type CodeTarget =
  | { kind: 'check'; check: string }
  | { kind: 'executor'; attempt: number }
  | { kind: 'edit'; attempt: number; edit: number; path: string };

/** Loads the code behind a step. */
export interface LoadCode {
  /** `ref` is `check/<id>` or `executor`. */
  source(ref: string): Promise<Source>;
  edit(attempt: number, edit: number): Promise<RequestedEdit>;
}

/** Runs `load` once and keeps its value or error. */
function useLoaded<T>(load: () => Promise<T>): { value: T | null; error: string | null } {
  const [state, setState] = useState<{ value: T | null; error: string | null }>({ value: null, error: null });
  useEffect(() => {
    let current = true;
    load().then(
      (value) => current && setState({ value, error: null }),
      (e: Error) => current && setState({ value: null, error: e.message }),
    );
    return () => { current = false; };
    // Read once per opening; the drawer is keyed by its target.
  }, []);
  return state;
}

/** The colored tokens of `content`, or `null` until the highlighter has loaded and when it cannot color it. */
function useTokens(content: string, path: string): Token[][] | null {
  const [tokens, setTokens] = useState<Token[][] | null>(null);
  useEffect(() => {
    let current = true;
    highlight(content, path).then((lines) => current && setTokens(lines), () => {});
    return () => { current = false; };
  }, [content, path]);
  return tokens;
}

/** One line as text, colored when its tokens are known. */
const colored = (line: string, tokens: Token[] | undefined) =>
  tokens ? tokens.map((t, i) => <span key={i} style={{ color: t.color }}>{t.content}</span>) : line;

/** Code with line numbers and highlighting, as text. */
function Code({ content, path, label }: { content: string; path: string; label: string }) {
  const tokens = useTokens(content, path);
  const lines = content.replace(/\n$/, '').split('\n');
  return (
    <pre tabIndex={0} className="code" aria-label={label}>
      {lines.map((line, i) => (
        <span key={i} className="line" data-line={i + 1}>
          {colored(line, tokens?.[i])}
          {'\n'}
        </span>
      ))}
    </pre>
  );
}

/** `text` without its final newline, and its lines; empty text has none. */
function side(text: string): { content: string; lines: string[] } {
  const content = text.replace(/\n$/, '');
  return { content, lines: text === '' ? [] : content.split('\n') };
}

/**
 * The change from `before` to `after` as one highlighted diff by line: `-` removed, `+` added, unchanged lines
 * unmarked. Each side is highlighted on its own, so the grammar never reads mixed code. There are no line
 * numbers, because the texts are fragments of a file.
 */
function Diff({ before, after, path, label }: { before: string; after: string; path: string; label: string }) {
  const old = side(before);
  const next = side(after);
  const oldTokens = useTokens(old.content, path);
  const newTokens = useTokens(next.content, path);
  // Every line ends with a newline here, so that a missing final one is not a change.
  const parts = diffLines(old.lines.map((l) => `${l}\n`).join(''), next.lines.map((l) => `${l}\n`).join(''));

  let o = 0;
  let n = 0;
  const rows = parts.flatMap((part) =>
    side(part.value).lines.map(() => {
      if (part.removed) return { mark: '-', kind: 'removed', line: old.lines[o], tokens: oldTokens?.[o++] };
      if (part.added) return { mark: '+', kind: 'added', line: next.lines[n], tokens: newTokens?.[n++] };
      o++;
      return { mark: ' ', kind: 'same', line: next.lines[n], tokens: newTokens?.[n++] };
    }),
  );
  return (
    <pre tabIndex={0} className="code" aria-label={label}>
      {rows.map((row, i) => (
        <span key={i} className={`diff-line ${row.kind}`}>
          <span className="mark">{row.mark} </span>
          {colored(row.line, row.tokens)}
          {'\n'}
        </span>
      ))}
    </pre>
  );
}

/** A load error; nothing else is shown in its place. */
const Failed = ({ error }: { error: string }) => <p role="alert" className="error">The code could not be loaded ({error}).</p>;

function SourceView({ code, reference }: { code: LoadCode; reference: string }) {
  const { value, error } = useLoaded(() => code.source(reference));
  if (error) return <Failed error={error} />;
  if (!value) return <p>Loading…</p>;
  return (
    <>
      <p><code>{value.path}</code>, as committed when the run started</p>
      <Code content={value.content} path={value.path} label={value.path} />
    </>
  );
}

function TaskView({ attempt, load }: { attempt: number; load: LoadEvidence }) {
  const { value, error } = useLoaded(() => load(attempt, 'task.md'));
  if (error) return <p role="alert" className="error">task.md could not be loaded ({error}).</p>;
  if (value === null) return <p>Loading…</p>;
  return <Code content={value} path="task.md" label={`Task of attempt ${attempt}`} />;
}

function EditView({ code, attempt, edit }: { code: LoadCode; attempt: number; edit: number }) {
  const { value, error } = useLoaded(() => code.edit(attempt, edit));
  if (error) return <Failed error={error} />;
  if (!value) return <p>Loading…</p>;
  return (
    <>
      <p className="notice">This is what the executor asked to change. The diff of attempt {attempt} shows what was kept.</p>
      {value.cut && <p className="notice warn">The content was too long and is shown only in part.</p>}
      {value.remark && (
        <>
          <h4>Executor said</h4>
          <blockquote className="remark">{value.remark}</blockquote>
          {value.remarkCut && <p className="notice warn">The remark was too long and is shown only in part.</p>}
        </>
      )}
      <h4>{value.old === null ? 'Asked to write the whole file' : 'Asked to change'}</h4>
      <Diff before={value.old ?? ''} after={value.new} path={value.path} label="Requested change" />
    </>
  );
}

/** The drawer's heading. */
function title(target: CodeTarget): string {
  if (target.kind === 'check') return `Check ${target.check}`;
  if (target.kind === 'executor') return `Executor of attempt ${target.attempt}`;
  return `Edit ${target.edit} of attempt ${target.attempt}: ${target.path}`;
}

/** Props of {@link CodeDrawer}. */
export interface CodeDrawerProps {
  target: CodeTarget;
  code: LoadCode;
  /** Reads an attempt's evidence; used for its task. */
  load: LoadEvidence;
  onClose(): void;
}

/**
 * A drawer beside the page with the code behind a step. It is not modal, so the tables keep updating and stay
 * usable. `Escape` or `Close` closes it and focus returns to what opened it. Give it a `key` per target.
 *
 * @example
 * <CodeDrawer target={{ kind: 'check', check: 'build' }} code={code} load={load} onClose={close} />
 */
export default function CodeDrawer({ target, code, load, onClose }: CodeDrawerProps) {
  const close = useRef<HTMLButtonElement>(null);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const [task, setTask] = useState(false);
  useEffect(() => close.current?.focus(), []);
  const dismiss = (): void => {
    onClose();
    opener?.focus();
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <aside className="drawer" role="dialog" aria-labelledby="drawer-h">
      <div className="viewer-head">
        <h3 id="drawer-h">{title(target)}</h3>
        <button ref={close} type="button" className="secondary small" onClick={dismiss}>Close</button>
      </div>
      {target.kind === 'check' && <SourceView code={code} reference={`check/${target.check}`} />}
      {target.kind === 'executor' && (
        <>
          <button type="button" className="link" aria-expanded={task} onClick={() => setTask(!task)}>
            {task ? 'Hide' : 'Show'} the task of attempt {target.attempt}
          </button>
          {task && <TaskView attempt={target.attempt} load={load} />}
          <SourceView code={code} reference="executor" />
        </>
      )}
      {target.kind === 'edit' && <EditView code={code} attempt={target.attempt} edit={target.edit} />}
    </aside>
  );
}
