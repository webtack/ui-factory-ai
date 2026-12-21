// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FactoryController } from './controller.ts';
import { loadConfig } from './config.ts';
import { PlannerError, planCard } from './planner.ts';

const valid = '```json\n{"title":"Save","requirements":["Is a native button"]}\n```';

describe('planCard', () => {
  it('accepts valid output wrapped in a code fence and applies defaults', async () => {
    const card = await planCard('a save button', async () => valid);
    expect(card).toEqual({ title: 'Save', component: 'Save button', requirements: ['Is a native button'] });
  });
  it('rejects text that is not JSON', async () => {
    await expect(planCard('x', async () => 'I would build a button')).rejects.toBeInstanceOf(PlannerError);
  });
  it('rejects JSON that is not a card and keeps the raw output', async () => {
    const error = await planCard('x', async () => '{"title":"","requirements":[]}').catch((e) => e);
    expect(error).toBeInstanceOf(PlannerError);
    expect(error.raw).toContain('requirements');
  });
});

describe('manual bypass', () => {
  it('creates a run from a hand-written card without calling the planner', async () => {
    const runsDir = mkdtempSync(join(tmpdir(), 'factory-plan-'));
    let planned = false;
    const controller = new FactoryController(loadConfig({ budgetUsd: 1, runsDir }), { generate: async () => void (planned = true) as never });
    const run = await controller.createRun({ order: 'x', card: { title: 'T', component: 'Save button', requirements: ['r'] }, checkerDigest: 'd' });
    expect(planned).toBe(false);
    expect(run.status).toBe('draft');
    rmSync(runsDir, { recursive: true, force: true });
  });
  it('plans a draft when no card is given, and a failed plan creates no run', async () => {
    const runsDir = mkdtempSync(join(tmpdir(), 'factory-plan-'));
    const good = new FactoryController(loadConfig({ budgetUsd: 1, runsDir }), { generate: async () => valid });
    expect((await good.createRun({ order: 'x', checkerDigest: 'd' })).card.title).toBe('Save');
    const bad = new FactoryController(loadConfig({ budgetUsd: 1, runsDir }), { generate: async () => 'nope' });
    await expect(bad.createRun({ order: 'x', checkerDigest: 'd' })).rejects.toBeInstanceOf(PlannerError);
    expect(bad.store.list()).toHaveLength(1);
    rmSync(runsDir, { recursive: true, force: true });
  });
});
