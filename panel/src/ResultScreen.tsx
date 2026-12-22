import { useState } from 'react';
import type { Client, Results, Run, RunEvent } from './api.ts';
import { CostSummary } from './CostSummary.tsx';
import { PreviewFrame } from './PreviewFrame.tsx';
import { loaders, ProgressTable, useProgress } from './ProgressTable.tsx';
import { runDuration } from './progress.ts';
import { SeededDefectLabel } from './SeededDefectLabel.tsx';
import { STAGE_LABEL, formatElapsed } from './wording.ts';

/** Props of {@link ResultScreen}. */
export interface ResultScreenProps {
  client: Client;
  run: Run;
  results: Results | null;
  /** Controller events in order; the source of the check results. */
  events: RunEvent[];
  onChanged(): Promise<void> | void;
}

/**
 * Message of a handoff status: the reason is named, and nothing claims more than was verified. A run handed to
 * a human is told apart by the verdict of its last attempt: none means it was never checked (the executor
 * changed nothing for an instruction), `stopped` means the time limit expired, anything else means the
 * attempt limit was reached. In the first two cases the run's `note` is the reason.
 *
 * @example
 * handoffMessage(run)?.text // 'The time limit of 600 seconds expired before the run finished. The run is handed to a human.'
 */
export function handoffMessage(run: Run): { text: string; tone: 'bad' | 'good' | '' } | null {
  switch (run.status) {
    case 'handed-to-human': {
      const verdict = run.attempts.length ? run.attempts.reduce((a, b) => (b.number > a.number ? b : a)).verdict : undefined;
      if (verdict === null || verdict === 'stopped') {
        const fallback = verdict === null ? 'The executor changed nothing, so no check was run.' : 'The time limit expired before the run finished.';
        return { tone: 'bad', text: `${run.note ?? fallback} The run is handed to a human.` };
      }
      return { tone: 'bad', text: `Attempt limit reached after ${run.attempts.length} attempts without passing the checks. The run is handed to a human.` };
    }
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
 * Heading, text and tone of the instruction section for a run status. Only the recorded decision is named: the
 * instruction is never called verified by a check, and it is asked to be compared only while it can still be
 * accepted.
 *
 * @example
 * instructionNotice('accepted').heading // 'Instruction, accepted by you'
 */
export function instructionNotice(status: Run['status']): { heading: string; text: string; tone: 'good' | '' } {
  switch (status) {
    case 'passed-awaiting-human':
      return { tone: '', heading: 'Instruction, verified by you', text: 'No automated check verified this instruction. Compare the component with it yourself before accepting.' };
    case 'accepted':
      return { tone: 'good', heading: 'Instruction, accepted by you', text: 'You accepted the component with this instruction. No automated check verified it.' };
    case 'declined':
      return { tone: '', heading: 'Instruction, declined by you', text: 'You declined the component. No automated check verified this instruction.' };
    default:
      return { tone: '', heading: 'Instruction', text: 'No automated check verified this instruction.' };
  }
}

/**
 * Screen 4, result: the verdict, the step table of every attempt with the counts of the latest one
 * (`passed` / `failed` / `not run`), the cost of the attempts, the verified commit SHA, the built component
 * (sandboxed preview) with the folder and files of the result, and the human accept or decline decision. A
 * diff and evidence files are shown only when the person opens them in the table. When the card has an
 * instruction it is shown next to the decision, stated as not checked automatically and worded by the run
 * status (see {@link instructionNotice}); it is never a row of the table.
 *
 * A green run reads "Checks passed, awaiting human acceptance"; neither choice is preselected, and
 * the words "accepted" and "published" appear only after a human recorded the decision.
 *
 * @example
 * <ResultScreen client={client} run={run} results={results} onChanged={refresh} />
 */
export function ResultScreen({ client, run, results, events, onChanged }: ResultScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<'accept' | 'decline' | null>(null);
  const attempts = results?.attempts ?? [];
  const last = attempts.length ? attempts.reduce((a, b) => (b.number > a.number ? b : a)) : null;
  const progress = useProgress(client, run, events);
  const latest = progress.attempts.find((a) => a.number === last?.number);
  const count = (s: 'passed' | 'failed' | 'not-run'): number => latest?.rows.filter((r) => r.kind === 'check' && r.state === s).length ?? 0;
  const checked = latest?.hasResults ?? false;
  const total = runDuration(events);
  const handoff = handoffMessage(run);
  const instruction = instructionNotice(run.status);
  // A build exists only for a verified commit with a preview; otherwise no component is shown.
  const built = Boolean(last?.sha && results?.previewUrl);

  async function decide(decision: 'accept' | 'decline'): Promise<void> {
    setPending(decision);
    setError(null);
    try {
      await client.decide(run.id, decision);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      // The buttons stay blocked until the screen shows what the controller recorded.
      await onChanged();
      setPending(null);
    }
  }

  return (
    <section aria-labelledby="result-h">
      <h2 id="result-h">4. Result</h2>
      {run.seededDefect && <SeededDefectLabel />}
      <p className={`notice ${run.status === 'passed-awaiting-human' ? 'good' : handoff?.tone ?? ''}`} data-testid="verdict">
        <strong>{STAGE_LABEL[run.status]}</strong>
        {handoff && <><br />{handoff.text}</>}
        {run.status === 'passed-awaiting-human' && <><br />A human decision is still required.</>}
      </p>

      {total !== null && <p><strong>Total run time:</strong> <span data-testid="total-time">{formatElapsed(total)}</span></p>}

      <h3>Checks{last ? ` (attempt ${last.number})` : ''}</h3>
      {checked
        ? <p>{count('passed')} passed, {count('failed')} failed, {count('not-run')} not run. A check that did not run is not a pass.</p>
        : <p>No checker report is available for this run.</p>}
      {progress.attempts.length > 0 && <ProgressTable progress={progress} {...loaders(client, run.id)} />}
      <p className="notice">Automated accessibility checks cover only a subset of problems; a passing run does not prove the component is fully accessible.</p>

      <CostSummary run={run} />

      <h3>Verified commit</h3>
      <p>{last?.sha ? <code data-testid="sha">{last.sha}</code> : 'No commit was verified.'}</p>

      <h3>Component</h3>
      {built && results?.previewUrl ? (
        <PreviewFrame url={results.previewUrl} />
      ) : <p>No build is available, so there is no preview.</p>}
      {results?.component && (
        <>
          <p>Component folder: <code data-testid="component-folder">{results.component.path}</code></p>
          <ul aria-label="Component files">
            {results.component.files.map((f) => <li key={f}><code>{f}</code></li>)}
          </ul>
        </>
      )}

      {run.card.instruction && (
        <section aria-labelledby="instruction-h">
          <h3 id="instruction-h">{instruction.heading}</h3>
          <blockquote className="instruction" data-testid="instruction">{run.card.instruction}</blockquote>
          <p className={`notice ${instruction.tone}`}>{instruction.text}</p>
        </section>
      )}

      {error && <p role="alert" className="error">{error}</p>}
      {run.status === 'passed-awaiting-human' && (
        <div role="group" aria-label="Human decision">
          <button onClick={() => void decide('accept')} disabled={pending !== null}>{pending === 'accept' ? 'Accepting…' : 'Accept'}</button>
          <button className="secondary" onClick={() => void decide('decline')} disabled={pending !== null}>{pending === 'decline' ? 'Declining…' : 'Decline'}</button>
        </div>
      )}
    </section>
  );
}
