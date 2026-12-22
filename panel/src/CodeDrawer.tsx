import { useEffect, useRef, useState } from 'react';
import type { RequestedEdit, Source } from './api.ts';
import type { LoadEvidence } from './EvidenceViewer.tsx';
import { highlight, type Token } from './highlight.ts';

/** What the drawer shows: a check's definition, the executor adapter of an attempt, or a requested edit. */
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

/**
 * Code with line numbers and highlighting, as text. It is scrolled to the marked lines. Until the highlighter
 * has loaded, and if it cannot, the code is shown uncolored.
 */
function Code({ content, path, range = null, label }: { content: string; path: string; range?: Source['range']; label: string }) {
  const [tokens, setTokens] = useState<Token[][] | null>(null);
  const first = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let current = true;
    highlight(content, path).then((lines) => current && setTokens(lines), () => {});
    return () => { current = false; };
  }, [content, path]);
  useEffect(() => { first.current?.scrollIntoView?.({ block: 'start' }); }, [range?.start]);

  const lines = content.replace(/\n$/, '').split('\n');
  return (
    <pre tabIndex={0} className="code" aria-label={label}>
      {lines.map((line, i) => {
        const marked = range !== null && i + 1 >= range.start && i + 1 <= range.end;
        return (
          <span key={i} ref={range?.start === i + 1 ? first : undefined} className={marked ? 'line marked' : 'line'} data-line={i + 1}>
            {tokens?.[i] ? tokens[i].map((t, j) => <span key={j} style={{ color: t.color }}>{t.content}</span>) : line}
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
      <p><code>{value.path}</code>, as committed when the run started{value.range && `; lines ${value.range.start}–${value.range.end} perform this check`}</p>
      <Code content={value.content} path={value.path} range={value.range} label={value.path} />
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
      {value.old !== null && (
        <>
          <h4>Asked to replace</h4>
          <Code content={value.old} path={value.path} label="Asked to replace" />
        </>
      )}
      <h4>{value.old === null ? 'Asked to write the whole file' : 'Asked to write'}</h4>
      <Code content={value.new} path={value.path} label="Asked to write" />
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
