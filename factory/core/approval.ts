import { type Card, hashCard, parseCard } from './card.ts';
import { IllegalTransitionError } from './states.ts';
import type { RunRecord, RunStore } from './store.ts';

/**
 * Submits a draft card for human approval (`draft` -> `awaiting-approval`).
 *
 * @example
 * submitForApproval(store, run.id);
 */
export function submitForApproval(store: RunStore, id: string): RunRecord {
  return store.apply(id, 'submit');
}

/**
 * Replaces the card (component and params). Any earlier approval is void: the run returns to `awaiting-approval`
 * (or stays in `draft`) and execution cannot start until the new version is approved.
 *
 * @throws {IllegalTransitionError} when the run is already executing or finished.
 * @example
 * editCard(store, id, { ...card, params: { ...card.params, text: 'Pay' } });
 */
export function editCard(store: RunStore, id: string, next: Card): RunRecord {
  const run = store.read(id);
  const card = parseCard(next);
  const hash = hashCard(card);
  if (hash === run.cardHash) return run;
  // Check the state machine before touching the record, so an illegal edit changes nothing.
  store.apply(id, 'edit', { oldCardHash: run.cardHash, cardHash: hash });
  const updated = store.read(id);
  updated.card = card;
  updated.cardHash = hash;
  updated.approval = null;
  store.save(updated);
  return updated;
}

/**
 * Approves one specific card version. The caller names the hash it reviewed; if the card changed in
 * the meantime the approval is refused instead of silently covering the new text.
 *
 * @throws {Error} when `cardHash` is not the current card version.
 * @throws {IllegalTransitionError} when the run is not awaiting approval.
 * @example
 * approveCard(store, id, run.cardHash);
 */
export function approveCard(store: RunStore, id: string, cardHash: string): RunRecord {
  const run = store.read(id);
  if (run.status !== 'awaiting-approval') throw new IllegalTransitionError(run.status, 'approve');
  if (run.cardHash !== cardHash) {
    throw new Error(`Approval refused: the card changed (approved ${cardHash}, current ${run.cardHash}). Review the new version.`);
  }
  store.apply(id, 'approve', { cardHash });
  const updated = store.read(id);
  updated.approval = { cardHash, approvedAt: new Date().toISOString() };
  store.save(updated);
  return updated;
}
