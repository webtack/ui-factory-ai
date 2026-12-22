import { useEffect, useState } from 'react';
import type { Check, Client, Component, Results, Run } from './api.ts';
import { executorChanges, summarizeDiff, type DiffFile } from './diff.ts';
import { PreviewFrame } from './PreviewFrame.tsx';
import { CHECK_LABEL, STAGE_LABEL } from './wording.ts';

/** Props of {@link ResultScreen}. */
export interface ResultScreenProps {
  client: Client;
  run: Run;
  results: Results | null;
  onChanged(): Promise<void> | void;
}

/**
 * Message of a handoff status: the reason is named, and nothing claims more than was verified. A handoff whose
 * last attempt has no verdict was never checked (the executor changed nothing for an instruction); it is told
 * apart from the attempt limit, whose last attempt failed.
 */
export function handoffMessage(run: Run): { text: string; tone: 'bad' | 'good' | '' } | null {
  switch (run.status) {
    case 'handed-to-human':
      if (run.attempts.length && run.attempts.reduce((a, b) => (b.number > a.number ? b : a)).verdict === null) {
        return { tone: 'bad', text: `${run.note ?? 'The executor changed nothing, so no check was run.'} The run is handed to a human.` };
      }
      return { tone: 'bad', text: `Attempt limit reached after ${run.attempts.length} attempts without passing the checks. The run is handed to a human.` };
    case 'environment-error':
      return { tone: 'bad', text: `The checker could not run (${run.note ?? 'environment problem'}). This is not a detected defect in the component, and the result says nothing about its quality.` };
    case 'isolation-violation':
      return { tone: 'bad', text: 'Isolation violation: the checker snapshot or the approved checker digest did not verify. The result cannot be trusted.' };
    case 'stopped':
      return { tone: 'bad', text: 'The run was stopped by a human. It was not completed and nothing was accepted.' };
    default:
      return null;
  }
}

/**
 * The files the executor changed, with their added and removed line counts. Paths under `checker/` are not
 * listed (the executor does not own them; its workspace simply has no checker folder). A binary or renamed file
 * is listed without counts. An empty list says that the executor changed no files.
 *
 * @example
 * <ChangedFiles diff={diffText} />
 */
export function ChangedFiles({ diff }: { diff: string }) {
  const files = executorChanges(summarizeDiff(diff));
  if (files.length === 0) return <p>The executor changed no files.</p>;
  const counts = (f: DiffFile): string => (f.added === undefined || f.removed === undefined ? (f.binary ? 'binary file' : 'no content changes') : `+${f.added} −${f.removed}`);
  return (
    <>
      <p>{files.length} {files.length === 1 ? 'file' : 'files'} changed by the executor.</p>
      <ul aria-label="Changed files">
        {files.map((f) => (
          <li key={f.path}><code>{f.path}</code>{f.renamedFrom ? ` (renamed from ${f.renamedFrom})` : ''} <span>{counts(f)}</span></li>
        ))}
      </ul>
    </>
  );
}

/**
 * Screen 4, result: the verdict, the checks table (`passed` / `failed` / `not run`), the verified
 * commit SHA, the built component (sandboxed preview) with its source file, the folder and files of the result,
 * the files the executor changed,
 * and the human accept or decline decision. The full diff and the links to the evidence are collapsed under
 * "Technical details". When the card has an instruction it is shown next to the decision, stated as not
 * checked automatically; it is never a row of the checks table.
 *
 * A green run reads "Checks passed, awaiting human acceptance"; neither choice is preselected, and
 * the words "accepted" and "published" appear only after a human recorded the decision.
 *
 * @example
 * <ResultScreen client={client} run={run} results={results} onChanged={refresh} />
 */
export function ResultScreen({ client, run, results, onChanged }: ResultScreenProps) {
  const [diff, setDiff] = useState<string | null>(null);
  const [components, setComponents] = useState<Component[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempts = results?.attempts ?? [];
  const last = attempts.length ? attempts.reduce((a, b) => (b.number > a.number ? b : a)) : null;
  const checks: Check[] = last?.report?.checks ?? [];
  const count = (s: Check['status']): number => checks.filter((c) => c.status === s).length;
  const handoff = handoffMessage(run);

  useEffect(() => {
    let current = true;
    setDiff(null);
    if (last?.sha) client.getDiff(run.id, last.number).then((d) => current && setDiff(d), () => current && setDiff(null));
    return () => { current = false; };
  }, [client, run.id, last?.number, last?.sha]);

  useEffect(() => {
    let current = true;
    client.getComponents().then((c) => current && setComponents(c), () => current && setComponents([]));
    return () => { current = false; };
  }, [client]);

  // A build exists only for a verified commit with a preview; otherwise no component or source is stated.
  const source = components.find((c) => c.id === run.card.component)?.source ?? null;
  const built = Boolean(last?.sha && results?.previewUrl);

  async function decide(decision: 'accept' | 'decline'): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await client.decide(run.id, decision);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      await onChanged();
    }
  }

  return (
    <section aria-labelledby="result-h">
      <h2 id="result-h">4. Result</h2>
      <p className={`notice ${run.status === 'passed-awaiting-human' ? 'good' : handoff?.tone ?? ''}`} data-testid="verdict">
        <strong>{STAGE_LABEL[run.status]}</strong>
        {handoff && <><br />{handoff.text}</>}
        {run.status === 'passed-awaiting-human' && <><br />A human decision is still required.</>}
      </p>

      <h3>Checks{last ? ` (attempt ${last.number})` : ''}</h3>
      {checks.length ? (
        <>
          <p>{count('passed')} passed, {count('failed')} failed, {count('not-run')} not run. A check that did not run is not a pass.</p>
          <table>
            <thead><tr><th>Check</th><th>Status</th><th>Reason</th></tr></thead>
            <tbody>
              {checks.map((c) => (
                <tr key={c.id}><td>{c.id}</td><td className={`st-${c.status}`}>{CHECK_LABEL[c.status]}</td><td>{c.reason ?? ''}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      ) : <p>No checker report is available for this run.</p>}
      <p className="notice">Automated accessibility checks cover only a subset of problems; a passing run does not prove the component is fully accessible.</p>

      <h3>Verified commit</h3>
      <p>{last?.sha ? <code data-testid="sha">{last.sha}</code> : 'No commit was verified.'}</p>

      <h3>Component</h3>
      {built && results?.previewUrl ? (
        <>
          <PreviewFrame url={results.previewUrl} />
          {source && <p>Component source: <code data-testid="component-source">{source}</code></p>}
        </>
      ) : <p>No build is available, so there is no preview and no verified component source.</p>}
      {results?.component && (
        <>
          <p>Component folder: <code data-testid="component-folder">{results.component.path}</code></p>
          <ul aria-label="Component files">
            {results.component.files.map((f) => <li key={f}><code>{f}</code></li>)}
          </ul>
        </>
      )}

      {last?.sha && (
        <>
          <h3>Changed by the executor</h3>
          {diff === null ? <p>Loading the changes…</p> : <ChangedFiles diff={diff} />}
          <details>
            <summary>Technical details</summary>
            <h4>Full diff</h4>
            {diff === null ? <p>Loading the changes…</p> : <pre aria-label="Diff">{diff}</pre>}
            <h4>Evidence</h4>
            <ul>
              {['report.md', 'report.json', 'checker.log'].map((f) => <li key={f}><a href={client.evidenceUrl(run.id, last.number, f)} target="_blank" rel="noreferrer">{f}</a></li>)}
            </ul>
          </details>
        </>
      )}

      {run.card.instruction && (
        <section aria-labelledby="instruction-h">
          <h3 id="instruction-h">Instruction, verified by you</h3>
          <blockquote className="instruction" data-testid="instruction">{run.card.instruction}</blockquote>
          <p className="notice">No automated check verified this instruction. Compare the component with it yourself before accepting.</p>
        </section>
      )}

      {error && <p role="alert" className="error">{error}</p>}
      {run.status === 'passed-awaiting-human' && (
        <div role="group" aria-label="Human decision">
          <button onClick={() => void decide('accept')} disabled={busy}>Accept</button>
          <button className="secondary" onClick={() => void decide('decline')} disabled={busy}>Decline</button>
        </div>
      )}
    </section>
  );
}
