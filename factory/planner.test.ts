// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FactoryController } from './controller.ts';
import { loadConfig } from './config.ts';
import { ComponentError } from './core/registry.ts';
import { createFixtureRepo } from './isolation/fixture.ts';
import { buttonComponent } from './core/testButton.ts';
import { PlannerError, planCard, plannerPrompt } from './planner.ts';

const valid = '```json\n{"title":"Save","requirements":["Is a native button"]}\n```';
const button = buttonComponent();

describe('planCard', () => {
  it('accepts valid output wrapped in a code fence and applies defaults', async () => {
    const card = await planCard('a save button', async () => valid, button);
    expect(card).toEqual({ title: 'Save', component: 'button', requirements: ['Is a native button'] });
  });
  it('rejects text that is not JSON', async () => {
    await expect(planCard('x', async () => 'I would build a button', button)).rejects.toBeInstanceOf(PlannerError);
  });
  it('rejects JSON that is not a card and keeps the raw output', async () => {
    const error = await planCard('x', async () => '{"title":"","requirements":[]}', button).catch((e) => e);
    expect(error).toBeInstanceOf(PlannerError);
    expect(error.raw).toContain('requirements');
  });
  it('lists the declared params in the prompt and accepts a card with valid params', async () => {
    const prompt = plannerPrompt('a red Pay button', button);
    expect(prompt).toContain('background: one of white, navy, red, yellow');
    expect(prompt).toContain('size: one of small, normal, xl');
    const card = await planCard('x', async () => '{"title":"Pay","requirements":["r"],"params":{"text":"Pay","background":"red"}}', button);
    expect(card.params).toEqual({ text: 'Pay', background: 'red' });
  });
  it('rejects a planned card whose params are outside the declaration', async () => {
    const error = await planCard('x', async () => '{"title":"Pay","requirements":["r"],"params":{"background":"hotpink"}}', button).catch((e) => e);
    expect(error).toBeInstanceOf(PlannerError);
    expect(error.message).toContain('hotpink');
  });
  it('builds the prompt from the component label and id', () => {
    const prompt = plannerPrompt('an order', { id: 'toggle', label: 'Toggle switch', declaration: { params: {}, palettes: {}, sizes: [] } });
    expect(prompt).toContain('(Toggle switch)');
    expect(prompt).toContain('"component": "toggle"');
    expect(prompt).not.toContain('Save');
  });
});

/** A controller on a throw-away repo whose checker supports `button`. */
function setup(generate?: (prompt: string) => Promise<string>) {
  const repo = createFixtureRepo();
  const runsDir = mkdtempSync(join(tmpdir(), 'factory-plan-'));
  const controller = new FactoryController(loadConfig({ budgetUsd: 1, repoRoot: repo.dir, runsDir }), { generate });
  const cleanup = () => {
    rmSync(runsDir, { recursive: true, force: true });
    rmSync(repo.dir, { recursive: true, force: true });
  };
  return { controller, cleanup };
}

describe('manual bypass', () => {
  it('creates a run from a hand-written card without calling the planner', async () => {
    let planned = false;
    const { controller, cleanup } = setup(async () => void (planned = true) as never);
    const run = await controller.createRun({ order: 'x', card: { title: 'T', component: 'button', requirements: ['r'] }, checkerDigest: 'd' });
    expect(planned).toBe(false);
    expect(run.status).toBe('draft');
    cleanup();
  });
  it('plans a draft when no card is given, and a failed plan creates no run', async () => {
    const good = setup(async () => valid);
    expect((await good.controller.createRun({ order: 'x', checkerDigest: 'd' })).card.title).toBe('Save');
    good.cleanup();
    const bad = setup(async () => 'nope');
    await expect(bad.controller.createRun({ order: 'x', checkerDigest: 'd' })).rejects.toBeInstanceOf(PlannerError);
    expect(bad.controller.store.list()).toHaveLength(0);
    bad.cleanup();
  });
});

describe('component in the planner path', () => {
  it('puts the registry label into the prompt', async () => {
    let seen = '';
    const { controller, cleanup } = setup(async (prompt) => ((seen = prompt), valid));
    await controller.createRun({ order: 'x', checkerDigest: 'd' });
    expect(seen).toContain('(Button)');
    cleanup();
  });
  it('rejects a planned card that names an unsupported component and creates no run', async () => {
    const { controller, cleanup } = setup(async () => '{"title":"Dialog","component":"modal","requirements":["Opens"]}');
    const error = await controller.createRun({ order: 'a modal', checkerDigest: 'd' }).catch((e) => e);
    expect(error).toBeInstanceOf(ComponentError);
    expect(error.message).toContain('"modal"');
    expect(error.message).toContain('button');
    expect(controller.store.list()).toHaveLength(0);
    cleanup();
  });
  it('does not call the planner for an unsupported requested component', async () => {
    let planned = false;
    const { controller, cleanup } = setup(async () => void (planned = true) as never);
    await expect(controller.createRun({ order: 'x', component: 'modal', checkerDigest: 'd' })).rejects.toBeInstanceOf(ComponentError);
    expect(planned).toBe(false);
    cleanup();
  });
});
