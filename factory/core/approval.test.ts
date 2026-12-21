// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { approveCard, editCard, submitForApproval } from './approval.ts';
import { hashCard } from './card.ts';
import { IllegalTransitionError } from './states.ts';
import { RunStore } from './store.ts';

const card = { title: 'Save', component: 'Save button', requirements: ['Is a native button'] };
let dir: string;
let store: RunStore;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'factory-store-'));
  store = new RunStore(dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const make = () => store.create({ order: 'make a save button', card, limits: { maxFixAttempts: 2, budgetUsd: 5 }, checkerDigest: 'd', checkerDigestSource: 'supplied' });

describe('approval gate', () => {
  it('approves a specific version and records it', () => {
    const run = make();
    submitForApproval(store, run.id);
    const approved = approveCard(store, run.id, run.cardHash);
    expect(approved.status).toBe('approved');
    expect(JSON.parse(readFileSync(join(store.dir(run.id), 'approval.json'), 'utf8')).cardHash).toBe(run.cardHash);
  });

  it('returns to awaiting-approval when the card is edited after approval', () => {
    const run = make();
    submitForApproval(store, run.id);
    approveCard(store, run.id, run.cardHash);
    const edited = editCard(store, run.id, { ...card, requirements: ['Is a native button', 'Has a label'] });
    expect(edited.status).toBe('awaiting-approval');
    expect(edited.approval).toBeNull();
    expect(edited.cardHash).toBe(hashCard(edited.card));
    expect(edited.cardHash).not.toBe(run.cardHash);
  });

  it('refuses to approve a stale hash', () => {
    const run = make();
    submitForApproval(store, run.id);
    editCard(store, run.id, { ...card, title: 'Save v2' });
    expect(() => approveCard(store, run.id, run.cardHash)).toThrow(/card changed/);
  });

  it('refuses to approve a run that is not awaiting approval', () => {
    const run = make();
    expect(() => approveCard(store, run.id, run.cardHash)).toThrow(IllegalTransitionError);
  });

  it('refuses an edit while executing', () => {
    const run = make();
    submitForApproval(store, run.id);
    approveCard(store, run.id, run.cardHash);
    store.apply(run.id, 'start');
    expect(() => editCard(store, run.id, { ...card, title: 'x' })).toThrow(IllegalTransitionError);
    expect(store.read(run.id).card.title).toBe('Save');
  });

  it('keeps an ordered event log', () => {
    const run = make();
    submitForApproval(store, run.id);
    const events = store.events(run.id);
    expect(events.map((e) => e.seq)).toEqual([1, 2]);
    expect(events[1]).toMatchObject({ type: 'status', data: { status: 'awaiting-approval' } });
  });
});
