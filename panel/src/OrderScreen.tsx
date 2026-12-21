import { useEffect, useState } from 'react';
import { type Card, type CheckInfo, type Client, type Component, type ParamDeclaration, type Run } from './api.ts';
import { contrastRatio, MIN_CONTRAST } from './contrast.ts';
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

/** The params a declaration offers, as `name -> default` (empty for a component without parameters). */
const defaultsOf = (decl: ParamDeclaration | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(decl?.params ?? {}).map(([name, spec]) => [name, spec.default]));

/** Given params plus the declared default for each omitted one: what the card means. */
const effective = (decl: ParamDeclaration | undefined, params: Record<string, string> | undefined): Record<string, string> => ({ ...defaultsOf(decl), ...params });

/** The card with the chosen params attached (only when the component declares parameters). */
const withParams = (card: Card, decl: ParamDeclaration | undefined, params: Record<string, string>): Card =>
  Object.keys(decl?.params ?? {}).length ? { ...card, params: effective(decl, params) } : card;

/**
 * Warning text when the chosen text and background colours have a contrast ratio below the WCAG minimum, or `null`.
 * Only for a declaration with `background` and `color` palette parameters. It never blocks the order.
 */
function contrastWarning(decl: ParamDeclaration | undefined, params: Record<string, string>): string | null {
  const value = (name: string): string | undefined => {
    const spec = decl?.params[name];
    return spec?.palette ? decl?.palettes[spec.palette]?.find((o) => o.id === effective(decl, params)[name])?.value : undefined;
  };
  const [fg, bg] = [value('color'), value('background')];
  if (!fg || !bg) return null;
  const ratio = contrastRatio(fg, bg);
  return ratio < MIN_CONTRAST
    ? `Low contrast: this text and background pair has a ratio of ${ratio.toFixed(1)}:1, below the ${MIN_CONTRAST}:1 that makes text readable. You can still order it; the checker decides whether the pair is acceptable.`
    : null;
}

/**
 * Screen 1, order: the user chooses a component and sets its parameters; there is no free text. The component is
 * chosen from a dropdown of the components the controller reports as supported (preselected when there is only
 * one); when the list cannot be loaded, an error is shown and no run can be created. Creating the run opens the
 * card review (the controller computes the checker digest; it is shown read-only once the run exists): the card
 * is the component and its params, shown with the read-only list of checks the checker will run for it. The card
 * is approved as one specific version. Editing the params voids the approval, and running always goes through an
 * explicit approval.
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
function useComponents(client: Client): { components: Component[] | null; error: string | null } {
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
  /** Values of the chosen component's parameters; pre-filled with its defaults. */
  const [params, setParams] = useState<Record<string, string>>({});
  const component = components?.find((c) => c.id === componentId);
  const declaration = component?.declaration;
  useEffect(() => setParams(defaultsOf(declaration)), [componentId, components]); // eslint-disable-line react-hooks/exhaustive-deps
  // With exactly one supported component there is nothing to choose: it is preselected.
  useEffect(() => { if (components?.length === 1) setComponentId(components[0].id); }, [components]);

  async function create(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const hasParams = Object.keys(declaration?.params ?? {}).length > 0;
      const run = await client.createRun({ component: componentId, ...(hasParams ? { params: effective(declaration, params) } : {}) });
      onCreated(run.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ready = Boolean(component) && (component?.checks?.length ?? 0) > 0;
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
      <ParamFields declaration={declaration} params={params} onChange={setParams} />
      {component && <ChecksList checks={component.checks} />}
      {error && <p role="alert" className="error">{error}</p>}
      <button onClick={() => void create()} disabled={busy || !ready}>Create run</button>
    </section>
  );
}

/**
 * The controls of the component's declared parameters: a text field, and a choice for each palette colour or
 * option list, offering exactly what the declaration lists. Shows the low-contrast warning for a bad colour pair.
 * Renders nothing for a component without parameters.
 *
 * @example
 * <ParamFields declaration={component.declaration} params={params} onChange={setParams} />
 */
function ParamFields({ declaration, params, onChange }: { declaration: ParamDeclaration | undefined; params: Record<string, string>; onChange(p: Record<string, string>): void }) {
  const entries = Object.entries(declaration?.params ?? {});
  if (!declaration || entries.length === 0) return null;
  const values = effective(declaration, params);
  const warning = contrastWarning(declaration, params);
  return (
    <fieldset>
      <legend>Parameters</legend>
      {entries.map(([name, spec]) => {
        const options = spec.palette ? declaration.palettes[spec.palette] : spec.options ? (declaration as unknown as Record<string, ParamDeclaration['sizes']>)[spec.options] : null;
        const id = `param-${name}`;
        return (
          <div key={name}>
            <label htmlFor={id}>{spec.label ?? name}</label>
            {options ? (
              <select id={id} value={values[name]} onChange={(e) => onChange({ ...values, [name]: e.target.value })}>
                {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            ) : (
              <input id={id} value={values[name]} maxLength={spec.maxLength} onChange={(e) => onChange({ ...values, [name]: e.target.value })} />
            )}
          </div>
        );
      })}
      {warning && <p role="status" className="notice bad" data-testid="contrast-warning">{warning}</p>}
    </fieldset>
  );
}

/**
 * The card of a run: the component by its label, its params (editable) and the read-only list of checks.
 * Saving changed params gives a new card version and voids an approval; "Approve and run" approves exactly the
 * version on screen. Approval is not possible while the checks cannot be read.
 */
function CardReview({ client, run, onChanged }: { client: Client; run: Run; onChanged(): Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { components, error: componentsError } = useComponents(client);
  const component = components?.find((c) => c.id === run.card.component);
  const declaration = component?.declaration;
  const [params, setParams] = useState<Record<string, string>>(run.card.params ?? {});
  // Edits are compared on the meaning of the card: the params with their defaults filled in.
  const dirty = JSON.stringify(effective(declaration, params)) !== JSON.stringify(effective(declaration, run.card.params));
  // An approval counts only for exactly the version it names.
  const approved = run.approval !== null && run.approval.cardHash === run.cardHash;
  const checksReadable = (component?.checks?.length ?? 0) > 0;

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

  const save = (): Promise<void> => act(async () => { await client.editCard(run.id, withParams({ component: run.card.component }, declaration, params)); });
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
      <p data-testid="card-component">Component: <strong>{component?.label ?? run.card.component}</strong></p>
      <ParamFields declaration={declaration} params={params} onChange={setParams} />
      {(components !== null || componentsError !== null) && <ChecksList checks={component?.checks} />}
      {dirty && <p className="notice">You have unsaved edits. Save them to get a new card version; any earlier approval is void.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="secondary" onClick={() => void save()} disabled={busy || !dirty}>Save card changes</button>
      <button onClick={() => void approveAndRun()} disabled={busy || dirty || !checksReadable}>Approve and run</button>
    </section>
  );
}
