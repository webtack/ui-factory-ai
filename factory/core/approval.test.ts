// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { approveCard, editCard, submitForApproval } from './approval.ts';
import { hashCard } from './card.ts';
import { IllegalTransitionError } from './states.ts';
import { RunStore } from './store.ts';

const card = { component: 'button' };
let dir: string;
let store: RunStore;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'factory-store-'));
  store = new RunStore(dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const make = () => store.create({ card, limits: { maxFixAttempts: 2, budgetUsd: 5 }, checkerDigest: 'd', checkerDigestSource: 'supplied' });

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
    const edited = editCard(store, run.id, { ...card, instruction: 'Label it Pay' });
    expect(edited.status).toBe('awaiting-approval');
    expect(edited.approval).toBeNull();
    expect(edited.cardHash).toBe(hashCard(edited.card));
    expect(edited.cardHash).not.toBe(run.cardHash);
  });

  it('refuses to approve a stale hash', () => {
    const run = make();
    submitForApproval(store, run.id);
    editCard(store, run.id, { ...card, instruction: 'Label it Pay' });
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
    expect(() => editCard(store, run.id, { ...card, instruction: 'x' })).toThrow(IllegalTransitionError);
    expect(store.read(run.id).card.instruction).toBeUndefined();
  });

  it('reads a run stored with title, requirements and notes with its recorded hash and approval unchanged', () => {
    const run = make();
    submitForApproval(store, run.id);
    approveCard(store, run.id, run.cardHash);
    // Rewrite run.json the way an older version stored it: the card still has the removed fields.
    const file = join(store.dir(run.id), 'run.json');
    const stored = JSON.parse(readFileSync(file, 'utf8'));
    stored.order = 'make a save button';
    stored.card = { title: 'Save', component: 'Save button', requirements: ['Is a native button'], notes: 'n' };
    stored.cardHash = 'recorded-hash-of-the-old-card';
    stored.approval = { cardHash: 'recorded-hash-of-the-old-card', approvedAt: '2026-01-01T00:00:00.000Z' };
    writeFileSync(file, JSON.stringify(stored));
    const read = store.read(run.id);
    expect(read.card).toEqual({ component: 'button' });
    expect(read.cardHash).toBe('recorded-hash-of-the-old-card');
    expect(read.approval).toEqual({ cardHash: 'recorded-hash-of-the-old-card', approvedAt: '2026-01-01T00:00:00.000Z' });
    // A state change saves the record again; the hash and approval still are not recomputed.
    store.apply(run.id, 'start');
    const after = store.read(run.id);
    expect(after.cardHash).toBe('recorded-hash-of-the-old-card');
    expect(after.approval?.cardHash).toBe('recorded-hash-of-the-old-card');
  });

  it('keeps an ordered event log', () => {
    const run = make();
    submitForApproval(store, run.id);
    const events = store.events(run.id);
    expect(events.map((e) => e.seq)).toEqual([1, 2]);
    expect(events[1]).toMatchObject({ type: 'status', data: { status: 'awaiting-approval' } });
  });
});
