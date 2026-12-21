import { useEffect, useState } from 'react';
import { ApiError, type Card, type Client, type Component, type Run } from './api.ts';
import { STAGE_LABEL } from './wording.ts';

/** Stacks the factory can build for. Only one exists today. */
const STACKS = ['React + TypeScript (Vite)'];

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

/** A card as the editor shows it: requirements are one per line. `component` is a registry key chosen from the dropdown. */
interface Draft {
  title: string;
  component: string;
  requirements: string;
  notes: string;
}

const toDraft = (card: Card): Draft => ({ title: card.title, component: card.component, requirements: card.requirements.join('\n'), notes: card.notes ?? '' });

const toCard = (draft: Draft): Card => ({
  title: draft.title.trim(),
  component: draft.component,
  requirements: draft.requirements.split('\n').map((r) => r.trim()).filter(Boolean),
  ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}),
});

/**
 * Screen 1, order: a free-text request, a component and a stack start a run. The component is chosen from a
 * dropdown of the components the controller reports as supported (preselected when there is only one); when the
 * list cannot be loaded, an error is shown and no run can be created. A run (the controller computes the checker digest;
 * it is shown read-only once the run exists); the generated
 * (or hand-written) requirement card is reviewed, edited and approved as one specific version.
 * Editing a card voids its approval, and running always goes through an explicit approval.
 *
 * @example
 * <OrderScreen client={client} run={state.run} onCreated={attach} onChanged={() => store.refresh()} />
 */
export function OrderScreen({ client, run, onCreated, onChanged }: OrderScreenProps) {
  return run ? <CardReview key={run.id} client={client} run={run} onChanged={onChanged} /> : <NewOrder client={client} onCreated={onCreated} />;
}

function NewOrder({ client, onCreated }: { client: Client; onCreated(runId: string): void }) {
  const [order, setOrder] = useState('');
  const [stack, setStack] = useState(STACKS[0]);
  const [manual, setManual] = useState(false);
  const [draft, setDraft] = useState<Draft>({ title: '', component: '', requirements: '', notes: '' });
  /** `null` while loading; the supported components once loaded. */
  const [components, setComponents] = useState<Component[] | null>(null);
  const [componentsError, setComponentsError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; raw?: string } | null>(null);

  useEffect(() => {
    let current = true;
    client.getComponents().then(
      (list) => {
        if (!current) return;
        setComponents(list);
        // With exactly one supported component there is nothing to choose: it is preselected.
        if (list.length === 1) setDraft((d) => ({ ...d, component: list[0].id }));
      },
      (e: Error) => current && setComponentsError(e.message),
    );
    return () => { current = false; };
  }, [client]);

  async function create(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const run = await client.createRun({ order: `${order.trim()}\n\nStack: ${stack}`, component: draft.component, ...(manual ? { card: toCard(draft) } : {}) });
      onCreated(run.id);
    } catch (e) {
      const raw = e instanceof ApiError && typeof e.body.raw === 'string' ? e.body.raw : undefined;
      setError({ message: (e as Error).message, raw });
      if (raw !== undefined) setManual(true);
    } finally {
      setBusy(false);
    }
  }

  const ready = order.trim() && draft.component && components?.some((c) => c.id === draft.component) && (!manual || (draft.title.trim() && toCard(draft).requirements.length));
  return (
    <section aria-labelledby="order-h">
      <h2 id="order-h">1. Order</h2>
      <label htmlFor="order">What should be built?</label>
      <textarea id="order" rows={3} value={order} onChange={(e) => setOrder(e.target.value)} placeholder="An accessible Save button" />
      <label htmlFor="component">Component</label>
      <select id="component" value={draft.component} disabled={components === null} onChange={(e) => setDraft({ ...draft, component: e.target.value })}>
        {components !== null && components.length !== 1 && <option value="">Choose a component</option>}
        {(components ?? []).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      {componentsError !== null && (
        <p role="alert" className="error">The supported components could not be loaded ({componentsError}). A run cannot be created until the controller answers; reload the page to try again.</p>
      )}
      <label htmlFor="stack">Stack</label>
      <select id="stack" value={stack} onChange={(e) => setStack(e.target.value)}>
        {STACKS.map((s) => <option key={s}>{s}</option>)}
      </select>
      <label><input type="checkbox" style={{ width: 'auto' }} checked={manual} onChange={(e) => setManual(e.target.checked)} /> I write the requirement card myself (skip the planner)</label>
      {manual && <CardFields draft={draft} onChange={setDraft} />}
      {error && (
        <div role="alert" className="error">
          {error.message}
          {error.raw !== undefined && <pre>{error.raw}</pre>}
          {error.raw !== undefined && <p>The planner output was not a valid card. Write the card by hand above and create the run again.</p>}
        </div>
      )}
      <button onClick={() => void create()} disabled={busy || !ready}>{manual ? 'Create run with this card' : 'Draft the card'}</button>
    </section>
  );
}

/** The editable parts of a card. The component is not editable here: it is chosen on the order and fixed for the run. */
function CardFields({ draft, onChange }: { draft: Draft; onChange(d: Draft): void }) {
  const set = (patch: Partial<Draft>): void => onChange({ ...draft, ...patch });
  return (
    <>
      <label htmlFor="card-title">Card title</label>
      <input id="card-title" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
      <label htmlFor="card-reqs">Behaviour, constraints and acceptance criteria (one per line)</label>
      <textarea id="card-reqs" rows={6} value={draft.requirements} onChange={(e) => set({ requirements: e.target.value })} />
      <label htmlFor="card-notes">Notes for the executor (optional)</label>
      <textarea id="card-notes" rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
    </>
  );
}

function CardReview({ client, run, onChanged }: { client: Client; run: Run; onChanged(): Promise<void> | void }) {
  const [draft, setDraft] = useState<Draft>(toDraft(run.card));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(toCard(draft)) !== JSON.stringify(run.card);
  // An approval counts only for exactly the version it names.
  const approved = run.approval !== null && run.approval.cardHash === run.cardHash;

  async function act(work: () => Promise<unknown>): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await work();
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  const save = (): Promise<void> => act(async () => { await client.editCard(run.id, toCard(draft)); });
  const approveAndRun = (): Promise<void> => act(async () => {
    if (run.status === 'draft') await client.submit(run.id);
    // The hash of the version on screen is the version that is approved.
    if (!approved) await client.approve(run.id, run.cardHash);
    await client.start(run.id);
  });

  return (
    <section aria-labelledby="card-h">
      <h2 id="card-h">1. Requirement card</h2>
      <p>
        Run <code>{run.id}</code>, version <code title={run.cardHash}>{run.cardHash.slice(0, 12)}</code>{' '}
        {approved ? <span className="badge ok">Approved</span> : <span className="badge warn">Not approved</span>}{' '}
        <span>{STAGE_LABEL[run.status]}</span>
      </p>
      <p data-testid="checker-digest">
        Checker digest <code title={run.checkerDigest}>{run.checkerDigest.slice(0, 12)}</code>, source:{' '}
        {run.checkerDigestSource === 'supplied' ? 'supplied by the caller' : 'automatic (computed from HEAD; it records which checker was used and is not a human review)'}
      </p>
      <p data-testid="card-component">Component: <code>{run.card.component}</code></p>
      <CardFields draft={draft} onChange={setDraft} />
      {dirty && <p className="notice">You have unsaved edits. Save them to get a new card version; any earlier approval is void.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="secondary" onClick={() => void save()} disabled={busy || !dirty}>Save card changes</button>
      <button onClick={() => void approveAndRun()} disabled={busy || dirty}>Approve and run</button>
    </section>
  );
}
