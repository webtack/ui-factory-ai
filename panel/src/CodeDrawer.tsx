import { Fragment, useEffect, useRef, useState } from 'react';
import { ApiError, type RequestedEdit, type Source } from './api.ts';
import { comparedWith, type LoadEvidence } from './EvidenceViewer.tsx';
import { highlight, type Token } from './highlight.ts';
import { fileInPatch, type PatchLine } from './patch.ts';

/** What the drawer shows: a check's file, the executor adapter of an attempt, or a file the attempt edited. */
export type CodeTarget =
  | { kind: 'check'; check: string }
  | { kind: 'executor'; attempt: number }
  /** `edits` are the numbers of the file's requested-edit records, read for their remarks. */
  | { kind: 'edit'; attempt: number; path: string; edits: number[] };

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

/**
 * A whole file as one highlighted diff by line: `-` removed, `+` added, unchanged lines unmarked, numbered as in
 * the new version. Each side is highlighted on its own, so the grammar never reads mixed code. The first change
 * is brought into view.
 */
function FileDiff({ lines, path, label }: { lines: PatchLine[]; path: string; label: string }) {
  const oldTokens = useTokens(lines.filter((l) => l.mark !== '+').map((l) => l.text).join('\n'), path);
  const newTokens = useTokens(lines.filter((l) => l.mark !== '-').map((l) => l.text).join('\n'), path);
  const view = useRef<HTMLPreElement>(null);
  // `scrollIntoView` is missing where nothing is laid out, as in jsdom.
  useEffect(() => view.current?.querySelector('.removed, .added')?.scrollIntoView?.({ block: 'center' }), []);

  let o = 0;
  let n = 0;
  return (
    <pre ref={view} tabIndex={0} className="code" aria-label={label}>
      {lines.map(({ mark, text }, i) => {
        const tokens = mark === '-' ? oldTokens?.[o] : newTokens?.[n];
        if (mark !== '+') o++;
        const number = mark === '-' ? '' : ++n;
        return (
          <span key={i} className={`diff-line ${mark === '-' ? 'removed' : mark === '+' ? 'added' : 'same'}`} data-line={number}>
            <span className="mark">{mark} </span>
            {colored(text, tokens)}
            {'\n'}
          </span>
        );
      })}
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

/**
 * The recorded remarks of a file's edits, as the executor's words: in the order of the edits, each distinct one
 * once. A remark that cannot be read is reported and does not hide the others.
 */
function Remarks({ code, attempt, edits }: { code: LoadCode; attempt: number; edits: number[] }) {
  const { value } = useLoaded(() => Promise.allSettled(edits.map((edit) => code.edit(attempt, edit))));
  if (!value) return null;
  const remarks = new Map<string, boolean>();
  for (const result of value) {
    if (result.status === 'fulfilled' && result.value.remark) remarks.set(result.value.remark, Boolean(result.value.remarkCut));
  }
  return (
    <>
      {value.some((result) => result.status === 'rejected') && <p role="alert" className="error">A remark of the executor could not be loaded.</p>}
      {remarks.size > 0 && <h4>Executor said</h4>}
      {[...remarks].map(([remark, cut]) => (
        <Fragment key={remark}>
          <blockquote className="remark">{remark}</blockquote>
          {cut && <p className="notice warn">The remark was too long and is shown only in part.</p>}
        </Fragment>
      ))}
    </>
  );
}

/** The whole file as the attempt changed it, from the attempt's `full.patch`. */
function ChangeView({ load, attempt, path }: { load: LoadEvidence; attempt: number; path: string }) {
  // `null` stands for a run recorded without whole files.
  const { value, error } = useLoaded(async () => {
    try {
      return { patch: await load(attempt, 'full.patch') };
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return { patch: null };
      throw e;
    }
  });
  if (error) return <Failed error={error} />;
  if (!value) return <p>Loading…</p>;
  if (value.patch === null) return <p className="notice">The whole file was not recorded for this run. The diff of attempt {attempt} shows the change.</p>;
  const file = fileInPatch(value.patch, path);
  if (!file) return <p className="notice">Attempt {attempt} left this file unchanged.</p>;
  if (file.binary) return <p className="notice">The file is not text, so only its name was recorded.</p>;
  if (file.lines.length === 0) return <p className="notice">Attempt {attempt} changed no lines of this file.</p>;
  return (
    <>
      <p>Compared with {comparedWith(attempt)}</p>
      <FileDiff lines={file.lines} path={path} label={`Changes of ${path}`} />
    </>
  );
}

/** The drawer's heading. */
function title(target: CodeTarget): string {
  if (target.kind === 'check') return `Check ${target.check}`;
  if (target.kind === 'executor') return `Executor of attempt ${target.attempt}`;
  return `Attempt ${target.attempt}: ${target.path}`;
}

/** Props of {@link CodeDrawer}. */
export interface CodeDrawerProps {
  target: CodeTarget;
  code: LoadCode;
  /** Reads an attempt's evidence; used for its task and its whole changed files. */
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
      {target.kind === 'edit' && (
        <>
          <Remarks code={code} attempt={target.attempt} edits={target.edits} />
          <ChangeView load={load} attempt={target.attempt} path={target.path} />
        </>
      )}
    </aside>
  );
}
