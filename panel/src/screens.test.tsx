import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Check, RunEvent, Status } from './api.ts';
import { App } from './App.tsx';
import { attempt, BUTTON_CHECKS, BUTTON_COMPONENT, fakeClient, fakeServer, type FakeServer } from './fake.ts';
import { RunStore, type EventSourceLike } from './store.ts';

const noStream = (): EventSourceLike => ({ addEventListener: () => {}, close: () => {} });

async function open(server: FakeServer) {
  window.location.hash = `run=${server.run.id}`;
  const client = fakeClient(server);
  const store = new RunStore({ client, openStream: noStream });
  render(<App client={client} store={store} />);
  await waitFor(() => expect(store.getState().run).not.toBeNull());
  return { store, client };
}

beforeEach(() => { window.location.hash = ''; });
afterEach(cleanup);

describe('order screen', () => {
  it('approves exactly the card version on screen and then starts the run', async () => {
    const server = fakeServer('draft');
    await open(server);
    expect(screen.getByText('Not approved')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Approve and run' }));
    await waitFor(() => expect(server.calls).toEqual(['submit', `approve ${'a'.repeat(64)}`, 'start']));
    // The controller moved the run to executing, so the run screen takes over.
    expect(await screen.findByRole('heading', { name: '3. Run' })).toBeTruthy();
  });

  it('shows the card by the component label with the read-only checks and no text editor', async () => {
    await open(fakeServer('awaiting-approval'));
    expect((await screen.findByTestId('card-component')).textContent).toBe('Component: Button');
    expect(screen.queryByLabelText('Card title')).toBeNull();
    expect(screen.queryByLabelText(/Behaviour, constraints/)).toBeNull();
    expect(screen.queryByLabelText(/Notes for the executor/)).toBeNull();
  });

  it('lists every check of the component with its id and title, none of them editable', async () => {
    await open(fakeServer('awaiting-approval'));
    const list = await screen.findByRole('list', { name: 'Checks that will verify the result' });
    const items = within(list).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(BUTTON_CHECKS.map((c) => `${c.id}: ${c.title}`));
    expect(within(list).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(list).queryAllByRole('button')).toHaveLength(0);
    expect(within(list).queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('an edit voids the approval: the card shows as not approved and must be approved again', async () => {
    const server = fakeServer('approved', { run: { approval: { cardHash: 'a'.repeat(64), approvedAt: 'x' } } });
    await open(server);
    expect(screen.getByText('Approved')).toBeTruthy();

    await userEvent.type(await screen.findByLabelText('Instruction (optional)'), 'Label it Pay');
    // Unsaved edits cannot be approved or run.
    expect((screen.getByRole('button', { name: 'Approve and run' }) as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Save card changes' }));
    expect(await screen.findByText('Not approved')).toBeTruthy();
    const card = JSON.stringify({ component: 'button', instruction: 'Label it Pay' });
    expect(server.calls).toContain(`editCard ${card}`);
    expect(server.calls).not.toContain('start');

    await userEvent.click(screen.getByRole('button', { name: 'Approve and run' }));
    await waitFor(() => expect(server.calls.slice(-2)).toEqual([`approve hash-of-${card}`, 'start']));
  });

  it('has exactly one text field and no parameter, stack or card editor on the order screen', async () => {
    const client = fakeClient(fakeServer('draft'));
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await waitFor(() => expect((screen.getByLabelText('Component') as HTMLSelectElement).value).toBe('button'));
    expect(screen.queryByLabelText('What should be built?')).toBeNull();
    expect(screen.queryByLabelText('Stack')).toBeNull();
    expect(screen.queryByLabelText(/I write the requirement card myself/)).toBeNull();
    expect(screen.queryByLabelText('Card title')).toBeNull();
    expect(screen.queryByLabelText(/Behaviour, constraints/)).toBeNull();
    expect(screen.queryByLabelText(/checker digest/i)).toBeNull();
    expect(screen.getAllByRole('textbox')).toEqual([screen.getByLabelText('Instruction (optional)')]);
    expect(screen.getAllByRole('combobox')).toEqual([screen.getByLabelText('Component')]);
    expect(screen.queryByRole('list', { name: 'Checks that will verify the result' })).toBeNull();
    expect(screen.queryByTestId('instruction-note')).toBeNull();
  });

  it('creates a run from the component only when the instruction is blank', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await waitFor(() => expect((screen.getByLabelText('Component') as HTMLSelectElement).value).toBe('button'));
    await userEvent.type(screen.getByLabelText('Instruction (optional)'), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Create run' }));
    await waitFor(() => expect(server.calls[0]).toContain('createRun'));
    expect(JSON.parse(server.calls[0].slice('createRun '.length))).toEqual({ component: 'button' });
  });

  it('creates a run with the instruction and says who verifies it', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await waitFor(() => expect((screen.getByLabelText('Component') as HTMLSelectElement).value).toBe('button'));
    await userEvent.type(screen.getByLabelText('Instruction (optional)'), 'Make it red');
    expect(screen.getByTestId('instruction-note').textContent).toMatch(/No automated check/);
    await userEvent.click(screen.getByRole('button', { name: 'Create run' }));
    await waitFor(() => expect(server.calls[0]).toContain('createRun'));
    expect(JSON.parse(server.calls[0].slice('createRun '.length))).toEqual({ component: 'button', instruction: 'Make it red' });
  });

  it('shows the instruction of the card and that no check verifies it', async () => {
    await open(fakeServer('awaiting-approval', { run: { card: { component: 'button', instruction: 'Make it red' } } }));
    expect((await screen.findByLabelText('Instruction (optional)') as HTMLTextAreaElement).value).toBe('Make it red');
    expect(screen.getByTestId('instruction-note').textContent).toMatch(/You verify it/);
    expect((screen.getByRole('button', { name: 'Save card changes' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows an error and blocks approval when the checks of the component cannot be read', async () => {
    const server = fakeServer('awaiting-approval', { components: [{ ...BUTTON_COMPONENT, checks: [] }] });
    await open(server);
    expect((await screen.findByTestId('checks-error')).textContent).toMatch(/cannot be approved/);
    expect((screen.getByRole('button', { name: 'Approve and run' }) as HTMLButtonElement).disabled).toBe(true);
    expect(server.calls).not.toContain('start');
  });

  it('shows an error and blocks approval when the components cannot be loaded on the card review', async () => {
    const server = fakeServer('awaiting-approval', { componentsError: 'connection refused' });
    await open(server);
    expect((await screen.findByTestId('checks-error')).textContent).toMatch(/cannot be approved/);
    expect((screen.getByRole('button', { name: 'Approve and run' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('offers only the supported components and preselects the only one', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    const select = (await screen.findByRole('option', { name: 'Button' })).closest('select') as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual(['Button']);
    expect(select.value).toBe('button');
  });

  it('asks to choose when several components are supported and sends the choice', async () => {
    const server = fakeServer('draft', { components: [BUTTON_COMPONENT, { id: 'toggle', label: 'Toggle switch', source: 'src/toggle/Toggle.tsx', checks: BUTTON_CHECKS }] });
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await screen.findByRole('option', { name: 'Toggle switch' });
    const create = screen.getByRole('button', { name: 'Create run' }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText('Component'), 'toggle');
    await userEvent.click(create);
    await waitFor(() => expect(server.calls.at(-1)).toContain('"component":"toggle"'));
  });

  it('shows an error and blocks creating a run when the components cannot be loaded', async () => {
    const server = fakeServer('draft', { componentsError: 'connection refused' });
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    expect((await screen.findByRole('alert')).textContent).toContain('connection refused');
    expect((screen.getByRole('button', { name: 'Create run' }) as HTMLButtonElement).disabled).toBe(true);
    expect(server.calls.some((c) => c.startsWith('createRun'))).toBe(false);
  });
});

describe('executor on the order and the card', () => {
  const stub = { name: 'stub', followsInstructions: false };
  const field = async () => (await screen.findByLabelText('Instruction (optional)')) as HTMLTextAreaElement;
  const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

  it('names a stub on the order, blocks the instruction and still creates a run without one', async () => {
    const server = fakeServer('draft', { executor: stub });
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    expect((await screen.findByTestId('executor')).textContent).toMatch(/stub.*cannot follow an instruction.*--executor claude/);
    expect((await field()).disabled).toBe(true);
    await waitFor(() => expect(button('Create run').disabled).toBe(false));
    await userEvent.click(button('Create run'));
    await waitFor(() => expect(server.calls[0]).toBe('createRun {"component":"button"}'));
  });

  it('does not run a card with an instruction with a stub, and lets the instruction be removed', async () => {
    const server = fakeServer('awaiting-approval', { executor: stub, run: { card: { component: 'button', instruction: 'Make it red' } } });
    await open(server);
    await screen.findByTestId('executor');
    await screen.findByRole('list', { name: 'Checks that will verify the result' });
    expect((await field()).disabled).toBe(true);
    expect(button('Approve and run').disabled).toBe(true);

    await userEvent.click(button('Remove instruction'));
    await userEvent.click(button('Save card changes'));
    expect(server.calls).toContain('editCard {"component":"button"}');
    await waitFor(() => expect(button('Approve and run').disabled).toBe(false));
  });

  it('allows neither creating nor running while the executor cannot be read', async () => {
    const order = fakeClient(fakeServer('draft', { executorError: 'connection refused' }));
    render(<App client={order} store={new RunStore({ client: order, openStream: noStream })} />);
    expect((await screen.findByRole('alert')).textContent).toContain('connection refused');
    expect(button('Create run').disabled).toBe(true);
    cleanup();

    await open(fakeServer('awaiting-approval', { executorError: 'connection refused' }));
    expect((await screen.findByRole('alert')).textContent).toContain('connection refused');
    await screen.findByRole('list', { name: 'Checks that will verify the result' });
    expect(button('Approve and run').disabled).toBe(true);
  });
});

const events = (...items: [string, Record<string, unknown>][]): RunEvent[] => items.map(([type, data], i) => ({ seq: i + 1, at: '2026-12-21T10:00:00Z', type, data }));

describe('run screen', () => {
  it('lists check events in order, shows attempt and limit, and never the agent conversation', async () => {
    const server = fakeServer('checking', {
      run: { attempts: [attempt(2, null, null)] },
      events: events(['status', { status: 'executing', attempt: 1 }], ['check-result', { attempt: 1, check: 'build', status: 'passed', reason: null }], ['check-result', { attempt: 1, check: 'focus-reachable', status: 'failed', reason: 'no focus ring' }]),
      previewUrl: 'http://127.0.0.1:4178/run-1/',
    });
    await open(server);
    const items = within(screen.getByRole('list', { name: 'Run events' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(['Stage: Executor is writing the component (attempt 1)', 'build passed', 'focus-reachable failed (no focus ring)']);
    expect(screen.getByTestId('attempt').textContent).toBe('2 of 3');
    const frame = screen.getByTitle('Component preview');
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts'); // no allow-same-origin
    expect(frame.getAttribute('src')).toBe('http://127.0.0.1:4178/run-1/');
  });

  it('stop shows "stopping" until the controller reports "stopped"', async () => {
    const server = fakeServer('executing');
    const { store } = await open(server);
    await userEvent.click(screen.getByRole('button', { name: 'Stop run' }));
    expect(server.calls).toContain('stop');
    expect(screen.getByRole('button', { name: 'Stopping…' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('status').textContent).toMatch(/Stopping/);
    expect(screen.queryByText('Stopped')).toBeNull(); // not claimed before the controller says so

    server.run = { ...server.run, status: 'stopped' };
    await act(() => store.refresh());
    expect(await screen.findByTestId('verdict')).toBeTruthy();
    expect(screen.getByTestId('verdict').textContent).toMatch(/^Stopped/);
  });
});

const checks: Check[] = [
  { id: 'build', status: 'passed', reason: null },
  { id: 'keyboard', status: 'passed', reason: null },
  { id: 'a11y-scan', status: 'passed', reason: null },
];

/** A build failure: the browser checks did not execute. */
const skippedChecks: Check[] = [
  { id: 'build', status: 'failed', reason: 'npm run build exited with code 1' },
  { id: 'keyboard', status: 'not-run', reason: 'The build failed' },
  { id: 'a11y-scan', status: 'not-run', reason: 'The build failed' },
];

const PREVIEW = 'http://127.0.0.1:4178/run-1/';

describe('result screen', () => {
  const sha = 'f'.repeat(40);
  const green = () => fakeServer('passed-awaiting-human', { run: { attempts: [attempt(1, sha)] }, checks, previewUrl: PREVIEW });

  it('green run: awaiting human acceptance, both choices offered, neither preselected, nothing "published"', async () => {
    await open(green());
    expect(screen.getByTestId('verdict').textContent).toContain('Checks passed, awaiting human acceptance');
    const group = screen.getByRole('group', { name: 'Human decision' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Accept', 'Decline']);
    for (const b of buttons) {
      expect(b.getAttribute('aria-pressed')).toBeNull();
      expect(b.hasAttribute('disabled')).toBe(false);
    }
    expect(within(group).queryAllByRole('radio')).toHaveLength(0);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/published|accepted/i);
  });

  it('shows not-run as "not run" and does not count it as passed', async () => {
    await open(fakeServer('handed-to-human', { run: { attempts: [attempt(1, sha, 'failed')] }, checks: skippedChecks }));
    const row = screen.getByRole('row', { name: /a11y-scan/ });
    expect(within(row).getByText('not run')).toBeTruthy();
    expect(screen.getByText(/0 passed, 1 failed, 2 not run/)).toBeTruthy();
    expect(document.body.textContent).not.toContain('visual-reference');
  });

  it('shows the verified SHA and the evidence links', async () => {
    await open(green());
    expect(screen.getByTestId('sha').textContent).toBe(sha);
    expect(screen.getByRole('link', { name: 'report.md' }).getAttribute('href')).toBe('/runs/run-1/attempts/1/evidence/report.md');
    expect(screen.getByRole('link', { name: 'report.json' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'checker.log' })).toBeTruthy();
  });

  it('shows the sandboxed preview of the build', async () => {
    await open(green());
    const frame = screen.getByTitle('Component preview');
    expect(frame.getAttribute('src')).toBe(PREVIEW);
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
  });

  it('shows no source path, no list of changed files and no diff', async () => {
    await open(green());
    expect(screen.queryByTestId('component-source')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Changed files' })).toBeNull();
    expect(screen.queryByLabelText('Diff')).toBeNull();
    expect(document.body.textContent).not.toMatch(/Changed by the executor|Component source|Full diff/);
  });

  it('shows no preview when there is no build', async () => {
    await open(fakeServer('handed-to-human', { run: { attempts: [attempt(1, null, 'failed')] }, checks: skippedChecks, previewUrl: null }));
    expect(screen.queryByTitle('Component preview')).toBeNull();
    expect(screen.getByText(/No build is available/)).toBeTruthy();
  });

  it('records the human decision only on an explicit click', async () => {
    const server = green();
    await open(server);
    expect(server.calls).not.toContain('decide accept');
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(screen.getByTestId('verdict').textContent).toContain('Accepted by a human'));
    expect(server.calls).toContain('decide accept');
    expect(screen.queryByRole('group', { name: 'Human decision' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/published/i);
  });

  it('shows the instruction next to the decision as not checked, with no row in the checks table', async () => {
    const instruction = 'Label it Pay and make it red';
    await open(fakeServer('passed-awaiting-human', { run: { card: { component: 'button', instruction }, attempts: [attempt(1, sha)] }, checks, previewUrl: PREVIEW }));
    expect(screen.getByTestId('instruction').textContent).toBe(instruction);
    expect(screen.getByText(/No automated check verified this instruction/)).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Human decision' })).toBeTruthy();
    expect(screen.getByText(/3 passed, 0 failed, 0 not run/)).toBeTruthy();
    expect(screen.queryByRole('row', { name: /instruction/i })).toBeNull();
  });

  const decided: [Status, string, string][] = [
    ['passed-awaiting-human', 'Instruction, verified by you', 'No automated check verified this instruction. Compare the component with it yourself before accepting.'],
    ['accepted', 'Instruction, accepted by you', 'You accepted the component with this instruction. No automated check verified it.'],
    ['declined', 'Instruction, declined by you', 'You declined the component. No automated check verified this instruction.'],
    ['handed-to-human', 'Instruction', 'No automated check verified this instruction.'],
    ['stopped', 'Instruction', 'No automated check verified this instruction.'],
  ];
  it.each(decided)('%s words the instruction by the decision', async (status, heading, text) => {
    await open(fakeServer(status, { run: { card: { component: 'button', instruction: 'Label it Pay' }, attempts: [attempt(1, sha)] }, checks, previewUrl: PREVIEW }));
    const section = screen.getByRole('region', { name: heading });
    const notice = within(section).getByText(text);
    expect(notice.classList.contains('good')).toBe(status === 'accepted');
  });

  it('has no "Reason" column when no check has a reason', async () => {
    await open(green());
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Check', 'Status']);
    expect(within(screen.getByRole('row', { name: /keyboard/ })).getAllByRole('cell')).toHaveLength(2);
  });

  it('shows the "Reason" column when a check has a reason, next to its check', async () => {
    const mixed: Check[] = [checks[0], { id: 'keyboard', status: 'failed', reason: 'no focus ring' }];
    await open(fakeServer('handed-to-human', { run: { attempts: [attempt(1, sha, 'failed')] }, checks: mixed }));
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Check', 'Status', 'Reason']);
    expect(within(screen.getByRole('row', { name: /keyboard/ })).getByText('no focus ring')).toBeTruthy();
    expect(within(screen.getByRole('row', { name: /build/ })).getAllByRole('cell')).toHaveLength(3);
  });

  it('says nothing about an instruction on the result when the card has none', async () => {
    await open(green());
    expect(screen.queryByTestId('instruction')).toBeNull();
    expect(document.body.textContent).not.toMatch(/instruction/i);
  });

  it('declined is shown as declined', async () => {
    await open(green());
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    await waitFor(() => expect(screen.getByTestId('verdict').textContent).toContain('Declined by a human'));
  });

  const handoffs: [Status, RegExp][] = [
    ['handed-to-human', /Attempt limit reached after 3 attempts without passing the checks/],
    ['environment-error', /checker could not run.*not a detected defect/],
    ['isolation-violation', /checker snapshot or the approved checker digest did not verify/],
    ['stopped', /stopped by a human.*nothing was accepted/i],
  ];
  it.each(handoffs)('%s has its own message naming the reason, and no decision buttons', async (status, message) => {
    await open(fakeServer(status, { run: { attempts: [attempt(1, sha, 'failed'), attempt(2, sha, 'failed'), attempt(3, sha, 'failed')], note: 'executor could not start' }, checks }));
    expect(screen.getByTestId('verdict').textContent).toMatch(message);
    expect(screen.queryByRole('group', { name: 'Human decision' })).toBeNull();
  });

  it('an idle executor is named as the reason, not the attempt limit', async () => {
    const note = 'The executor changed no file (exit code 1), so the instruction was not carried out and no check was run.';
    await open(fakeServer('handed-to-human', { run: { card: { component: 'button', instruction: 'Label it Pay' }, attempts: [attempt(1, sha, null)], note } }));
    const verdict = screen.getByTestId('verdict').textContent;
    expect(verdict).toContain(note);
    expect(verdict).not.toMatch(/Attempt limit/);
    expect(screen.queryByRole('group', { name: 'Human decision' })).toBeNull();
  });

  it('a run without a report says so instead of showing an empty pass', async () => {
    await open(fakeServer('environment-error'));
    expect(screen.getByText('No checker report is available for this run.')).toBeTruthy();
    expect(screen.getByText('No commit was verified.')).toBeTruthy();
  });
});

describe('working state', () => {
  const started = (secondsAgo: number): RunEvent => ({ seq: 1, at: new Date(Date.now() - secondsAgo * 1000).toISOString(), type: 'status', data: { status: 'executing', attempt: 1 } });

  it('shows the indicator and a growing time counted from the start of the stage, also after a reload', async () => {
    // Opening the panel now, 65 s into the stage, is what a reload does.
    await open(fakeServer('executing', { events: [started(65)] }));
    expect(screen.getByTestId('working')).toBeTruthy();
    const elapsed = () => screen.getByTestId('elapsed').textContent;
    expect(elapsed()).toMatch(/^1 min [56] s$/);
    const before = elapsed();
    await waitFor(() => expect(elapsed()).not.toBe(before), { timeout: 3000 });
  });

  it('lists what the executor does, by action and file', async () => {
    const server = fakeServer('executing', {
      events: events(
        ['executor-activity', { attempt: 1, action: 'edit', path: 'src/button/button.css' }],
        ['executor-activity', { attempt: 1, action: 'search', path: null }],
        ['executor-activity', { attempt: 1, action: 'read', path: null }],
      ),
    });
    await open(server);
    expect(within(screen.getByRole('list', { name: 'Run events' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Attempt 1: executor edits src/button/button.css',
      'Attempt 1: executor searches files',
      'Attempt 1: executor reads a file outside the workspace',
    ]);
  });

  it('shows no indicator or timer once the run has ended', async () => {
    const server = fakeServer('executing', { events: [started(5)] });
    const { store } = await open(server);
    server.run = { ...server.run, status: 'stopped' };
    await act(() => store.refresh());
    expect(screen.queryByTestId('working')).toBeNull();
    expect(screen.queryByTestId('elapsed')).toBeNull();
  });
});

describe('executor cost', () => {
  const sha = 'f'.repeat(40);
  const spent = (costUsd: number) => ({ status: 'reported' as const, costUsd });
  const total = () => screen.getByTestId('cost-total').textContent;
  const lines = () => within(screen.getByRole('list', { name: 'Cost (estimate)' })).getAllByRole('listitem').map((li) => li.textContent);
  const run = (attempts: ReturnType<typeof attempt>[], status: Status = 'passed-awaiting-human', budgetUsd = 1) =>
    open(fakeServer(status, { run: { attempts, limits: { maxFixAttempts: 2, budgetUsd } } }));

  it('shows each reported cost and the total next to the budget, marked as an estimate', async () => {
    await run([attempt(1, sha, 'failed', spent(0.1)), attempt(2, sha, 'passed', spent(0.2))]);
    expect(lines()).toEqual(['Attempt 1: about $0.10', 'Attempt 2: about $0.20']);
    expect(total()).toBe('Total: about $0.30 of the $1.00 budget.');
    expect(screen.getByText(/estimate at list prices, not a bill/)).toBeTruthy();
  });

  it('shows an unreported cost as unknown and the total as at least the reported amount', async () => {
    await run([attempt(1, sha, 'failed', spent(0.1)), attempt(2, null, 'stopped', { status: 'unknown' })], 'stopped');
    expect(lines()).toEqual(['Attempt 1: about $0.10', 'Attempt 2: unknown']);
    expect(total()).toBe('Total: at least $0.10 of the $1.00 budget.');
  });

  it('shows a run recorded without usage as unknown, not as zero', async () => {
    await run([attempt(1, sha)]);
    expect(lines()).toEqual(['Attempt 1: unknown']);
    expect(total()).toBe('Total: unknown (budget $1.00).');
  });

  it('says that the stub called no model', async () => {
    await run([attempt(1, sha, 'passed', { status: 'no-model' })]);
    expect(lines()).toEqual(['Attempt 1: no model was called']);
    expect(total()).toBe('No model was called (budget $1.00).');
  });

  it('names no budget for a run without one', async () => {
    await run([attempt(1, sha, 'passed', { status: 'no-model' })], 'passed-awaiting-human', 0);
    expect(total()).toBe('No model was called.');
  });

  it('is shown on the run screen while the next attempt is still working', async () => {
    await run([attempt(1, sha, 'failed', spent(0.1)), attempt(2, null, null)], 'executing');
    expect(lines()).toEqual(['Attempt 1: about $0.10', 'Attempt 2: unknown until the executor finishes']);
    expect(total()).toBe('Total: at least $0.10 of the $1.00 budget.');
  });
});

describe('pending requests', () => {
  /** A request that answers only when the test says so. */
  const held = () => {
    let release = (): void => {};
    const answer = new Promise<void>((resolve) => { release = resolve; });
    return { answer, release: () => release() };
  };

  it('blocks a second "Create run" and says that the run is being created', async () => {
    const server = fakeServer('draft');
    const gate = held();
    const client = fakeClient(server);
    const create = client.createRun;
    client.createRun = async (input) => { const run = await create(input); await gate.answer; return run; };
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await waitFor(() => expect((screen.getByRole('button', { name: 'Create run' }) as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(screen.getByRole('button', { name: 'Create run' }));
    const pending = screen.getByRole('button', { name: 'Creating run…' }) as HTMLButtonElement;
    expect(pending.disabled).toBe(true);
    await userEvent.click(pending);
    expect(server.calls.filter((c) => c.startsWith('createRun'))).toHaveLength(1);
    await act(async () => gate.release());
  });

  it('blocks both decision buttons until the controller answers', async () => {
    const server = fakeServer('passed-awaiting-human', { run: { attempts: [attempt(1)] } });
    const gate = held();
    window.location.hash = 'run=run-1';
    const client = fakeClient(server);
    const decide = client.decide;
    client.decide = async (id, decision) => { await gate.answer; return decide(id, decision); };
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect((screen.getByRole('button', { name: 'Accepting…' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Decline' }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => gate.release());
    await waitFor(() => expect(screen.getByTestId('verdict').textContent).toContain('Accepted by a human'));
  });

  it('says that the run is starting and blocks the card buttons', async () => {
    const server = fakeServer('awaiting-approval');
    const gate = held();
    window.location.hash = 'run=run-1';
    const client = fakeClient(server);
    const start = client.start;
    client.start = async (id) => { await gate.answer; return start(id); };
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await screen.findByRole('list', { name: 'Checks that will verify the result' });
    await userEvent.click(screen.getByRole('button', { name: 'Approve and run' }));
    expect((screen.getByRole('button', { name: 'Starting…' }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => gate.release());
    expect(await screen.findByRole('heading', { name: '3. Run' })).toBeTruthy();
  });
});
