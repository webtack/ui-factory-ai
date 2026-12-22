import { useEffect, useState } from 'react';
import { type Card, type CheckInfo, type Client, type Component, type Executor, type Run } from './api.ts';
import { SeededDefectLabel } from './SeededDefectLabel.tsx';
import { STAGE_LABEL } from './wording.ts';

/** Props of {@link OrderScreen}. */
export interface OrderScreenProps {
  client: Client;
  /** The run being reviewed, or `null` before an order exists. */
  run: Run | null;
  /** Called with the id of a newly created run. */
  onCreated(runId: string): void;
  /** Called after any action, so the store refetches the run. */
  onChanged(): Promise<void> | void;
}

/** Longest instruction the controller accepts. */
const MAX_INSTRUCTION = 2000;

/** The card of a component with an instruction; a blank instruction is left out, as the controller does. */
const cardOf = (component: string, instruction: string): Card => (instruction.trim() ? { component, instruction: instruction.trim() } : { component });

/**
 * Screens 1 and 2, order and requirement card. On the order the user chooses a component and may write one
 * free-text instruction. The component is chosen from a dropdown of the components the controller reports as
 * supported (preselected when there is only one); when the list cannot be loaded, an error is shown and no run
 * can be created. Creating the run opens the card review (the controller computes the checker digest; it is
 * shown read-only once the run exists): the card is the component and the instruction, shown with the read-only
 * list of checks the checker will run. The card is approved as one specific version. Editing the instruction
 * voids the approval, and running always goes through an explicit approval.
 *
 * Both screens name the active executor. One that cannot follow an instruction blocks the instruction field,
 * and a card that already has an instruction cannot be run until it is removed. While the executor cannot be
 * read, a run can be neither created nor started.
 *
 * @example
 * <OrderScreen client={client} run={state.run} onCreated={attach} onChanged={() => store.refresh()} />
 */
export function OrderScreen({ client, run, onCreated, onChanged }: OrderScreenProps) {
  return run ? <CardReview key={run.id} client={client} run={run} onChanged={onChanged} /> : <NewOrder client={client} onCreated={onCreated} />;
}

/**
 * Loads the supported components once.
 *
 * @returns `components` (`null` while loading) and `error` (set when the controller could not be read).
 */
export function useComponents(client: Client): { components: Component[] | null; error: string | null } {
  const [components, setComponents] = useState<Component[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    client.getComponents().then((list) => current && setComponents(list), (e: Error) => current && setError(e.message));
    return () => { current = false; };
  }, [client]);
  return { components, error };
}

/**
 * Loads the active executor once.
 *
 * @returns `executor` (`null` while loading or unreadable) and `error` (set when the controller could not be read).
 */
function useExecutor(client: Client): { executor: Executor | null; error: string | null } {
  const [executor, setExecutor] = useState<Executor | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    client.getExecutor().then((value) => current && setExecutor(value), (e: Error) => current && setError(e.message));
    return () => { current = false; };
  }, [client]);
  return { executor, error };
}

/**
 * Names the active executor and, when it cannot follow an instruction, says how to get one that can. In seeded
 * defect mode it also shows the {@link SeededDefectLabel}.
 *
 * @example
 * <ExecutorNote executor={executor} error={error} />
 */
function ExecutorNote({ executor, error }: { executor: Executor | null; error: string | null }) {
  if (error !== null) {
    return <p role="alert" className="error">The active executor could not be read ({error}). A run cannot be created or started until the controller answers; reload the page to try again.</p>;
  }
  if (executor === null) return null;
  return (
    <>
      {executor.seededDefect && <SeededDefectLabel />}
      <p className={executor.followsInstructions ? undefined : 'notice'} data-testid="executor">
        Executor: <code>{executor.name}</code>.
        {!executor.followsInstructions && <> It cannot follow an instruction. To order one, restart the factory with <code>--executor claude</code>.</>}
      </p>
    </>
  );
}

/**
 * The checks the checker will run for a component, read-only, each with its id and title. When the controller
 * could not report them (or reported none) an error is shown instead, because a card cannot be approved without
 * seeing what will be verified. The user cannot add, remove or reword a check here.
 *
 * @example
 * <ChecksList checks={component.checks} />
 */
function ChecksList({ checks }: { checks: CheckInfo[] | undefined }) {
  if (!checks || checks.length === 0) {
    return <p role="alert" className="error" data-testid="checks-error">The checks for this component could not be read from the controller, so the card cannot be approved. Reload the page to try again.</p>;
  }
  return (
    <>
      <h3 id="checks-h">Checks that will verify the result</h3>
      <ul aria-labelledby="checks-h" data-testid="checks">
        {checks.map((c) => <li key={c.id}><code>{c.id}</code>: {c.title}</li>)}
      </ul>
      <p>These checks are fixed by the checker and cannot be changed here. Passing them does not prove full accessibility.</p>
    </>
  );
}

function NewOrder({ client, onCreated }: { client: Client; onCreated(runId: string): void }) {
  const { components, error: componentsError } = useComponents(client);
  const [componentId, setComponentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const { executor, error: executorError } = useExecutor(client);
  const component = components?.find((c) => c.id === componentId);
  // With exactly one supported component there is nothing to choose: it is preselected.
  useEffect(() => { if (components?.length === 1) setComponentId(components[0].id); }, [components]);

  async function create(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const run = await client.createRun(cardOf(componentId, instruction));
      onCreated(run.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="order-h">
      <h2 id="order-h">1. Order</h2>
      <label htmlFor="component">Component</label>
      <select id="component" value={componentId} disabled={components === null} onChange={(e) => setComponentId(e.target.value)}>
        {components !== null && components.length !== 1 && <option value="">Choose a component</option>}
        {(components ?? []).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      {componentsError !== null && (
        <p role="alert" className="error">The supported components could not be loaded ({componentsError}). A run cannot be created until the controller answers; reload the page to try again.</p>
      )}
      <ExecutorNote executor={executor} error={executorError} />
      <InstructionField value={instruction} onChange={setInstruction} disabled={!executor?.followsInstructions} />
      {error && <p role="alert" className="error">{error}</p>}
      <button onClick={() => void create()} disabled={busy || !component || !executor}>{busy ? 'Creating run…' : 'Create run'}</button>
    </section>
  );
}

/**
 * The one free-text field of an order and its card. While it holds text it says who verifies it.
 *
 * @example
 * <InstructionField value={instruction} onChange={setInstruction} disabled={!executor?.followsInstructions} />
 */
function InstructionField({ value, onChange, disabled }: { value: string; onChange(v: string): void; disabled: boolean }) {
  return (
    <>
      <label htmlFor="instruction">Instruction (optional)</label>
      <textarea id="instruction" rows={4} maxLength={MAX_INSTRUCTION} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      {value.trim() && <p className="notice" data-testid="instruction-note">No automated check verifies the instruction. You verify it yourself before accepting the result.</p>}
    </>
  );
}

/**
 * The card of a run: the component by its label, its instruction (editable) and the read-only list of checks.
 * Saving a changed instruction gives a new card version and voids an approval; "Approve and run" approves exactly the
 * version on screen. Approval is not possible while the checks or the executor cannot be read, or while the card
 * has an instruction the executor cannot follow; that instruction can be removed here.
 */
function CardReview({ client, run, onChanged }: { client: Client; run: Run; onChanged(): Promise<void> | void }) {
  const [pending, setPending] = useState<'save' | 'run' | null>(null);
  const busy = pending !== null;
  const [error, setError] = useState<string | null>(null);
  const { components, error: componentsError } = useComponents(client);
  const component = components?.find((c) => c.id === run.card.component);
  const [instruction, setInstruction] = useState(run.card.instruction ?? '');
  // Edits are compared on the meaning of the card: surrounding blanks do not make a new version.
  const dirty = instruction.trim() !== (run.card.instruction ?? '');
  // An approval counts only for exactly the version it names.
  const approved = run.approval !== null && run.approval.cardHash === run.cardHash;
  const checksReadable = (component?.checks?.length ?? 0) > 0;
  const { executor, error: executorError } = useExecutor(client);
  const incapable = executor !== null && !executor.followsInstructions;
  const runnable = executor !== null && !(incapable && run.card.instruction);

  async function act(kind: 'save' | 'run', work: () => Promise<unknown>): Promise<void> {
    setPending(kind);
    setError(null);
    try {
      await work();
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
      await onChanged();
    } finally {
      setPending(null);
    }
  }

  const save = (): Promise<void> => act('save', async () => { await client.editCard(run.id, cardOf(run.card.component, instruction)); });
  const approveAndRun = (): Promise<void> => act('run', async () => {
    if (run.status === 'draft') await client.submit(run.id);
    // The hash of the version on screen is the version that is approved.
    if (!approved) await client.approve(run.id, run.cardHash);
    await client.start(run.id);
  });

  return (
    <section aria-labelledby="card-h">
      <h2 id="card-h">2. Requirement card</h2>
      <p>
        Run <code>{run.id}</code>, version <code title={run.cardHash}>{run.cardHash.slice(0, 12)}</code>{' '}
        {approved ? <span className="badge ok">Approved</span> : <span className="badge warn">Not approved</span>}{' '}
        <span>{STAGE_LABEL[run.status]}</span>
      </p>
      <p data-testid="checker-digest">
        Checker digest <code title={run.checkerDigest}>{run.checkerDigest.slice(0, 12)}</code>, source:{' '}
        {run.checkerDigestSource === 'supplied' ? 'supplied by the caller' : 'automatic (computed from HEAD; it records which checker was used and is not a human review)'}
      </p>
      <p data-testid="card-component">Component: <strong>{component?.label ?? run.card.component}</strong></p>
      <ExecutorNote executor={executor} error={executorError} />
      <InstructionField value={instruction} onChange={setInstruction} disabled={!executor?.followsInstructions} />
      {incapable && run.card.instruction && (
        <>
          <p className="notice">This card has an instruction, so it cannot run with this executor. Remove the instruction and save, or restart the factory with <code>--executor claude</code>.</p>
          <button className="secondary" onClick={() => setInstruction('')} disabled={busy || instruction === ''}>Remove instruction</button>
        </>
      )}
      {(components !== null || componentsError !== null) && <ChecksList checks={component?.checks} />}
      {dirty && <p className="notice">You have unsaved edits. Save them to get a new card version; any earlier approval is void.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="secondary" onClick={() => void save()} disabled={busy || !dirty}>{pending === 'save' ? 'Saving…' : 'Save card changes'}</button>
      <button onClick={() => void approveAndRun()} disabled={busy || dirty || !checksReadable || !runnable}>{pending === 'run' ? 'Starting…' : 'Approve and run'}</button>
    </section>
  );
}
