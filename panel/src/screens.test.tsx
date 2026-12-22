import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Check, RequestedEdit, RunEvent, RunSummary, Status } from './api.ts';
import { App } from './App.tsx';
import { attempt, BUTTON_CHECKS, BUTTON_COMPONENT, checkEvents, fakeClient, fakeServer, makeRun, type FakeServer } from './fake.ts';
import { RunStore, type EventSourceLike } from './store.ts';
import { describeEvent } from './wording.ts';

const noStream = (): EventSourceLike => ({ addEventListener: () => {}, close: () => {} });

async function open(server: FakeServer) {
  if (server.events.length === 0 && server.checks.length) {
    const last = Math.max(...server.run.attempts.map((a) => a.number));
    server.events = checkEvents(last, server.checks);
  }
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

  it('shows the verified SHA and offers the evidence of the attempt', async () => {
    await open(green());
    expect(screen.getByTestId('sha').textContent).toBe(sha);
    for (const file of ['report.md', 'report.json', 'checker.log']) expect(screen.getByRole('button', { name: `${file} of attempt 1` })).toBeTruthy();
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

  it('lists no reasons when no check has one', async () => {
    await open(green());
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['#', 'Step', 'File', 'Status']);
    expect(screen.queryByRole('list', { name: 'Reasons' })).toBeNull();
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

  it('an expired time limit is named as the reason, not the attempt limit', async () => {
    const note = 'The time limit of 600 seconds expired before the run finished.';
    await open(fakeServer('handed-to-human', { run: { attempts: [attempt(1, null, 'stopped')], note } }));
    const verdict = screen.getByTestId('verdict').textContent;
    expect(verdict).toContain(note);
    expect(verdict).not.toMatch(/Attempt limit/);
    expect(describeEvent({ seq: 1, at: '', type: 'time-limit-reached', data: { timeLimitSeconds: 600 } })).toBe('Time limit of 600 seconds reached');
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

  it('shows the run time against the limit, counted from the start of the run', async () => {
    const at = new Date(Date.now() - 65_000).toISOString();
    await open(fakeServer('executing', { run: { limits: { maxFixAttempts: 2, budgetUsd: 0, timeLimitSeconds: 600 } }, events: [{ seq: 1, at, type: 'run-started', data: {} }, started(5)] }));
    expect(screen.getByTestId('run-time').textContent).toMatch(/^Run time: 1 min [56] s of 10 min$/);
  });

  it('shows no run time for a run without a recorded limit', async () => {
    await open(fakeServer('executing', { events: [{ seq: 1, at: new Date().toISOString(), type: 'run-started', data: {} }] }));
    expect(screen.queryByTestId('run-time')).toBeNull();
  });

  it('grows the duration of the attempt that is running', async () => {
    const running = { ...attempt(1, null, null), startedAt: new Date(Date.now() - 65_000).toISOString() };
    await open(fakeServer('executing', { run: { attempts: [running] }, events: [started(65)] }));
    const duration = () => screen.getByTestId('duration-1').textContent;
    expect(duration()).toMatch(/^1 min [56] s$/);
    const before = duration();
    await waitFor(() => expect(duration()).not.toBe(before), { timeout: 3000 });
  });

  it('shows the total run time without the wait for the decision', async () => {
    const event = (seq: number, at: string, type: string, status?: Status): RunEvent => ({ seq, at: `2026-12-21T${at}Z`, type, data: status ? { status } : {} });
    await open(fakeServer('accepted', { events: [
      event(1, '10:00:00', 'run-started'), event(2, '10:00:00', 'status', 'executing'),
      event(3, '10:00:03', 'status', 'passed-awaiting-human'), event(4, '11:00:00', 'status', 'accepted'),
    ] }));
    expect(screen.getByTestId('total-time').textContent).toBe('3 s');
  });

  it('shows no total run time for a run that never started', async () => {
    await open(fakeServer('stopped', { events: [] }));
    expect(screen.queryByTestId('total-time')).toBeNull();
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

const failed: Check[] = [
  { id: 'build', status: 'passed', reason: null },
  { id: 'focus-reachable', status: 'failed', reason: 'no focus ring' },
];
const fixed: Check[] = [
  { id: 'build', status: 'passed', reason: null },
  { id: 'focus-reachable', status: 'passed', reason: null },
];
const sha = 'f'.repeat(40);
/** The table of one attempt, or the comparison. */
const table = (name: string) => screen.getByRole('table', { name });
/** Each body row of a table as its cell texts, without the row number. */
const tableRows = (name: string) => within(table(name)).getAllByRole('row').slice(1)
  .filter((row) => row.className !== 'loader')
  .map((row) => [...row.children].slice(name.startsWith('Attempt') ? 1 : 0).map((c) => c.textContent));
/** A run whose first attempt was rejected and whose second passed. */
const fixedRun = (patch: Parameters<typeof fakeServer>[1] = {}) => fakeServer('passed-awaiting-human', {
  run: { attempts: [attempt(1, sha, 'failed'), attempt(2, sha)] },
  events: [...checkEvents(1, failed), ...checkEvents(2, fixed)],
  ...patch,
});
const SHARED = 'checker/lib/checks/build.mjs';
const BUTTON = 'checker/components/button/checks/focus-reachable.mjs';

describe('attempt tables', () => {
  it('shows a table per attempt with verdict and duration, the comparison and the reason of the first', async () => {
    await open(fixedRun());
    await waitFor(() => expect(tableRows('Attempt 1')).toEqual([['build', SHARED, 'passed'], ['focus-reachable', BUTTON, 'failed']]));
    expect(tableRows('Attempt 2')).toEqual([['build', SHARED, 'passed'], ['focus-reachable', BUTTON, 'passed']]);
    expect(screen.getByTestId('verdict-1').textContent).toBe('failed');
    expect(screen.getByTestId('duration-2').textContent).toBe('1 min 5 s');
    const comparison = tableRows('Change between attempts');
    expect(comparison).toContainEqual(['build', 'passed', 'passed', '=']);
    expect(comparison).toContainEqual(['focus-reachable', 'failed', 'passed', 'fixed']);
    // Checks of the component without a result are listed, not passed.
    expect(comparison).toContainEqual(['activate-enter', '-', '-', '-']);
    const reasons = within(screen.getByRole('list', { name: 'Reasons' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(reasons).toEqual(['focus-reachable, attempt 1: no focus ring']);
  });

  it('lists the executor start and its file actions in order, offering code for an edit but not a read', async () => {
    await open(fakeServer('executing', {
      run: { attempts: [attempt(1, null, null)] },
      events: events(
        ['executor-started', { attempt: 1, executor: 'claude' }],
        ['executor-activity', { attempt: 1, action: 'read', path: 'a.ts' }],
        ['executor-activity', { attempt: 1, action: 'edit', path: 'src/button/button.css', edit: 1 }],
      ),
    }));
    expect(tableRows('Attempt 1')).toEqual([
      ['Executor started', 'factory/executors/claude.ts', 'working'],
      ['reads', 'a.ts', ''],
      ['edits', 'src/button/button.css', ''],
    ]);
    // Nothing is committed yet, so the edited file offers no code.
    const names = within(table('Attempt 1')).getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['factory/executors/claude.ts']);
    expect(screen.getByTestId('loader').parentElement!.textContent).toBe('Executor is writing the component');
  });

  it('reads "checking" for the running check, and gives a check not started no row', async () => {
    await open(fakeServer('checking', {
      run: { attempts: [attempt(1, sha, null)] },
      events: events(['check-started', { attempt: 1, check: 'build' }]),
    }));
    await waitFor(() => expect(tableRows('Attempt 1')).toEqual([['build', SHARED, 'checking']]));
    expect(screen.queryByRole('table', { name: 'Change between attempts' })).toBeNull();
  });

  it('reads "-" for a stopped check and "invalid" for an invalid attempt', async () => {
    await open(fakeServer('stopped', {
      run: { attempts: [{ ...attempt(1, sha, 'invalid'), invalid: true }, attempt(2, null, 'stopped')] },
      events: [...checkEvents(1, fixed), { seq: 300, at: '', type: 'check-started', data: { attempt: 2, check: 'build' } }],
    }));
    expect(tableRows('Attempt 2')[0][2]).toBe('-');
    expect(screen.getByTestId('verdict-1').textContent).toBe('invalid');
    expect(screen.queryByRole('button', { name: 'Show diff of attempt 2' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Change between attempts' })).toBeNull();
  });
});

describe('code drawer', () => {
  const source = { path: BUTTON, content: 'const a = 1;\nexport default {\n  id: \'focus-reachable\',\n};\n' };
  const openCode = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }));
  const drawer = (name: string | RegExp) => screen.findByRole('dialog', { name });

  it('shows the file of a check with numbered lines, none marked, and closes with Escape or the overlay', async () => {
    const server = fixedRun({ code: { 'check/focus-reachable': source } });
    await open(server);
    expect(server.calls.some((c) => c.startsWith('code'))).toBe(false);
    await screen.findByRole('button', { name: /code of focus-reachable in attempt 1/ });
    await openCode(/code of focus-reachable in attempt 1/);
    const panel = await drawer('Check focus-reachable');
    const code = await within(panel).findByLabelText(BUTTON);
    expect([...code.querySelectorAll('.line')].map((l) => l.getAttribute('data-line'))).toEqual(['1', '2', '3', '4']);
    expect(code.querySelector('.marked')).toBeNull();
    expect(code.textContent).toBe(source.content);
    // The highlighter colors the tokens without changing the text.
    await waitFor(() => expect(code.querySelector('.line span[style]')).toBeTruthy(), { timeout: 5000 });
    expect(code.textContent).toBe(source.content);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/code of focus-reachable in attempt 1/);

    // A click on the overlay beside the drawer closes it too.
    const opener = screen.getByRole('button', { name: /code of focus-reachable in attempt 1/ });
    await userEvent.click(opener);
    await userEvent.click(await screen.findByTestId('backdrop'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByTestId('backdrop')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('shows the executor adapter and offers the task of the attempt', async () => {
    const server = fakeServer('executing', {
      run: { attempts: [attempt(1, null, null)] },
      events: events(['executor-started', { attempt: 1, executor: 'stub' }]),
      code: { executor: { path: 'factory/executors/stub.ts', content: 'export class StubExecutor {}' } },
      evidence: { '1/task.md': '# Build a button' },
    });
    await open(server);
    await openCode(/code of the executor in attempt 1/);
    const panel = await drawer('Executor of attempt 1');
    expect((await within(panel).findByLabelText('factory/executors/stub.ts')).textContent).toContain('StubExecutor');
    await userEvent.click(within(panel).getByRole('button', { name: 'Show the task of attempt 1' }));
    expect((await within(panel).findByLabelText('task.md of attempt 1')).textContent).toContain('# Build a button');
  });

  /** A whole-file patch of one file, from its marked lines. */
  const patchOf = (path: string, ...lines: string[]) => [`diff --git a/${path} b/${path}`, `--- a/${path}`, `+++ b/${path}`, '@@ -1 +1 @@', ...lines, ''].join('\n');

  /** Opens the drawer of `a.tsx`, edited as many times as there are remarks, in a committed attempt. */
  async function openChange(patch: string | null, remarks: (string | undefined)[] = [undefined], edits = remarks.map((_, i) => i + 1)) {
    await open(fakeServer('passed-awaiting-human', {
      run: { attempts: [attempt(1, sha)] },
      events: events(
        ['executor-activity', { attempt: 1, action: 'read', path: 'a.tsx' }],
        ...edits.map((edit): [string, Record<string, unknown>] => ['executor-activity', { attempt: 1, action: 'edit', path: 'a.tsx', edit }]),
      ),
      edits: Object.fromEntries(remarks.map((remark, i) => [`1/${i + 1}`, { path: 'a.tsx', old: 'x', new: 'y', cut: false, ...(remark ? { remark } : {}) }])),
      evidence: patch === null ? {} : { '1/full.patch': patch },
    }));
    await openCode(/a\.tsx, code of the changes in attempt 1/);
    const panel = await drawer('Attempt 1: a.tsx');
    await waitFor(() => expect(panel.textContent).not.toContain('Loading'));
    return panel;
  }
  const changes = (panel: HTMLElement) => within(panel).queryByLabelText('Changes of a.tsx');

  it('shows the whole file as one diff with the new line numbers, as text, with the first change in view', async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function () { scrolled.push(this); };
    try {
      const panel = await openChange(patchOf('a.tsx', ' a', '-<div>', '+<img src=x onerror=alert(1)>', ' c', '+d'));
      const diff = changes(panel)!;
      expect(diff.textContent).toBe('  a\n- <div>\n+ <img src=x onerror=alert(1)>\n  c\n+ d\n');
      expect([...diff.querySelectorAll('.diff-line')].map((l) => l.getAttribute('data-line'))).toEqual(['1', '', '2', '3', '4']);
      expect(panel.querySelector('img')).toBeNull();
      expect(panel.textContent).toContain('Compared with the version the run started from');
      expect(panel.textContent).not.toContain('Executor said');
      expect(scrolled.map((l) => l.textContent)).toEqual(['- <div>\n']);
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it('closes a diff when the browser returns a promise from scrolling it into view', async () => {
    Element.prototype.scrollIntoView = () => Promise.resolve();
    try {
      const panel = await openChange(patchOf('a.tsx', '+x'));
      await userEvent.click(within(panel).getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByRole('button', { name: /a\.tsx, code of the changes in attempt 1/ })).toBeTruthy();
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it('marks every line of a new file as added', async () => {
    expect(changes(await openChange(patchOf('a.tsx', '+x', '+y')))!.textContent).toBe('+ x\n+ y\n');
  });

  it('says that the attempt left the file unchanged and shows no diff', async () => {
    const panel = await openChange(patchOf('other.tsx', '+x'));
    expect(panel.textContent).toContain('left this file unchanged');
    expect(panel.querySelector('pre')).toBeNull();
  });

  it('says that the whole file was not recorded', async () => {
    const panel = await openChange(null);
    expect(panel.textContent).toContain('was not recorded');
    expect(panel.textContent).toContain('diff of attempt 1 shows the change');
    expect(panel.querySelector('pre')).toBeNull();
  });

  it('shows the remarks of the edits as the executor\'s words, as text, in order', async () => {
    const panel = await openChange(patchOf('a.tsx', '+x'), ['Change <b>a</b>.', 'Then b.']);
    expect(panel.textContent).toContain('Executor said');
    expect([...panel.querySelectorAll('blockquote')].map((q) => q.textContent)).toEqual(['Change <b>a</b>.', 'Then b.']);
    expect(panel.querySelector('blockquote b')).toBeNull();
  });

  it('shows a shared remark once', async () => {
    const panel = await openChange(patchOf('a.tsx', '+x'), ['Both.', 'Both.']);
    expect(panel.querySelectorAll('blockquote')).toHaveLength(1);
  });

  it('says that a remark cannot be read and still shows the diff', async () => {
    const panel = await openChange(patchOf('a.tsx', '+x'), ['Known.'], [1, 2]);
    expect(panel.textContent).toContain('remark of the executor could not be loaded');
    expect(panel.querySelector('blockquote')!.textContent).toBe('Known.');
    expect(changes(panel)).toBeTruthy();
  });

  it('shows an error and no empty content when the code cannot be read', async () => {
    await open(fixedRun());
    await screen.findByRole('button', { name: /code of build in attempt 2/ });
    await openCode(/code of build in attempt 2/);
    const panel = await drawer('Check build');
    expect((await within(panel).findByRole('alert')).textContent).toMatch(/could not be loaded/);
    expect(panel.querySelector('pre')).toBeNull();
  });
});

describe('code diff and evidence', () => {
  const patch = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-<div>\n+<button>\n';
  const openFile = async (file: string, number: number) => userEvent.click(screen.getByRole('button', { name: `${file === 'diff.patch' ? 'Show diff' : file} of attempt ${number}` }));

  const drawer = (name: string) => screen.findByRole('dialog', { name });

  it('opens a diff in the drawer only on request, with added and removed lines marked, as text', async () => {
    const server = fixedRun({ evidence: { '2/diff.patch': patch, '1/diff.patch': '' } });
    await open(server);
    expect(server.calls.some((c) => c.startsWith('evidence'))).toBe(false);
    await openFile('diff.patch', 2);
    const panel = await drawer('Attempt 2: code diff');
    const diff = await within(panel).findByLabelText('Code diff of attempt 2');
    expect(panel.textContent).toContain('Compared with attempt 1');
    expect(diff.querySelector('.add')?.textContent).toBe('+<button>\n');
    expect([...diff.querySelectorAll('.del')].map((e) => e.textContent)).toEqual(['-<div>\n']);
    expect(diff.querySelector('button')).toBeNull();

    await openFile('diff.patch', 1);
    const first = await drawer('Attempt 1: code diff');
    expect(await within(first).findByText('Attempt 1 changed nothing.')).toBeTruthy();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(within(first).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens a report in the drawer with numbered lines, and shows an error for a file that cannot be read', async () => {
    await open(fixedRun({ evidence: { '1/report.md': '# Report of one' } }));
    await openFile('report.md', 1);
    const report = await within(await drawer('Attempt 1: report.md')).findByLabelText('report.md of attempt 1');
    expect(report.textContent).toBe('# Report of one\n');
    expect(report.querySelector('.line')?.getAttribute('data-line')).toBe('1');
    expect(screen.getByRole('button', { name: 'report.md of attempt 1' }).getAttribute('aria-expanded')).toBe('true');
    await openFile('diff.patch', 2);
    const panel = await drawer('Attempt 2: code diff');
    expect((await within(panel).findByRole('alert')).textContent).toMatch(/could not be loaded/);
    expect(panel.querySelector('pre')).toBeNull();
  });

  it('offers feedback only for a fix attempt, no report before the checker ended and never an executor log', async () => {
    await open(fakeServer('checking', { run: { attempts: [attempt(1, sha, 'failed'), attempt(2, sha, null)] }, events: checkEvents(1, failed) }));
    const offered = screen.getAllByRole('button', { name: / of attempt / }).map((b) => b.getAttribute('aria-label'));
    expect(offered).toContain('feedback.md of attempt 2');
    expect(offered).not.toContain('feedback.md of attempt 1');
    expect(offered).not.toContain('report.md of attempt 2');
    expect(offered.join()).not.toContain('executor.log');
  });
});

describe('demo record page', () => {
  const demo = { run: makeRun({ id: 'run-demo', status: 'passed-awaiting-human', attempts: [attempt(1, sha, 'failed'), attempt(2, sha)] }), events: [...checkEvents(1, failed), ...checkEvents(2, fixed)], summary: '# Seeded defect demo' };
  const show = (server: FakeServer) => {
    window.location.hash = 'demo';
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
  };

  it('shows the record with both attempts, the seeded-defect statement and no action', async () => {
    show(fakeServer('draft', { demo, evidence: { '2/diff.patch': '' } }));
    expect((await screen.findByTestId('seeded')).textContent).toMatch(/not an agent mistake/);
    expect(tableRows('Change between attempts')).toContainEqual(['focus-reachable', 'failed', 'passed', 'fixed']);
    expect(screen.getByTestId('verdict').textContent).toBe('Checks passed, awaiting human acceptance');
    expect(screen.getByText('# Seeded defect demo')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /accept|decline|stop|run|create/i })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show diff of attempt 2' }));
    expect(await screen.findByText('Attempt 2 changed nothing.')).toBeTruthy();
  });

  it('says that there is no record and how to create one', async () => {
    show(fakeServer('draft'));
    expect((await screen.findByText(/There is no demo record/)).textContent).toContain('npm run demo');
  });
});

describe('runs page', () => {
  const listed = (id: string, patch: Partial<Extract<RunSummary, { status: Status }>> = {}): RunSummary =>
    ({ id, status: 'accepted', component: 'button', createdAt: '2026-12-22T10:00:00.000Z', attempts: 1, cardHash: 'a'.repeat(64), active: false, ...patch });

  function openRuns(server: FakeServer) {
    window.location.hash = 'runs';
    const client = fakeClient(server);
    const store = new RunStore({ client, openStream: noStream });
    render(<App client={client} store={store} />);
  }
  const rows = async () => within(await screen.findByRole('table', { name: 'Runs' })).getAllByRole('row').slice(1);

  it('lists the runs newest first with status wording that claims no more than the run', async () => {
    openRuns(fakeServer('draft', { runs: [
      listed('run-1', { createdAt: '2026-12-21T08:05:09.000Z' }),
      listed('run-2', { status: 'passed-awaiting-human', instruction: 'Label it Pay', attempts: 2 }),
    ] }));
    const [first, second] = await rows();
    expect(within(first).getAllByRole('cell').map((c) => c.textContent)).toEqual(['2026-12-22 10:00', 'run-2', 'button', 'Label it Pay', '2', 'Checks passed, awaiting human acceptance']);
    expect(second.textContent).toContain('2026-12-21 08:05');
    expect(within(second).getByRole('link', { name: 'run-1' }).getAttribute('href')).toBe('#run=run-1');
    expect(screen.getByRole('link', { name: 'Runs' }).getAttribute('aria-current')).toBe('page');
    // The page offers no action on a run.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('says when there are no runs', async () => {
    openRuns(fakeServer('draft'));
    expect(await screen.findByText('There are no runs yet.')).toBeTruthy();
  });

  it('shows a load error instead of an empty history', async () => {
    openRuns(fakeServer('draft', { runsError: 'controller down' }));
    expect((await screen.findByRole('alert')).textContent).toContain('controller down');
    expect(screen.queryByText('There are no runs yet.')).toBeNull();
  });

  it('lists an unreadable run without a link', async () => {
    openRuns(fakeServer('draft', { runs: [{ id: 'run-broken', unreadable: true }] }));
    const [row] = await rows();
    expect(row.textContent).toContain('run-broken');
    expect(row.textContent).toContain('cannot be read');
    expect(within(row).queryByRole('link')).toBeNull();
  });

  it('marks only an in-progress run this server is not executing', async () => {
    openRuns(fakeServer('draft', { runs: [
      listed('run-done'),
      listed('run-live', { status: 'checking', active: true }),
      listed('run-left', { status: 'executing' }),
    ] }));
    const marked = (await rows()).map((r) => r.textContent?.includes('not running in this server'));
    expect(marked).toEqual([true, false, false]);
  });

  it.each([
    ['passed-awaiting-human' as const, ['Accept', 'Decline']],
    ['declined' as const, []],
  ])('opens a %s run from the list with the actions of its screen', async (status, actions) => {
    openRuns(fakeServer(status, { runs: [listed('run-1', { status })] }));
    await userEvent.click(await screen.findByRole('link', { name: 'run-1' }));
    expect(await screen.findByRole('heading', { name: '4. Result' })).toBeTruthy();
    const group = screen.queryByRole('group', { name: 'Human decision' });
    expect(group ? within(group).getAllByRole('button').map((b) => b.textContent) : []).toEqual(actions);
  });

  it('shows a loading message, not the order form, while the chosen run loads', async () => {
    window.location.hash = 'run=run-1';
    const client = { ...fakeClient(fakeServer('accepted')), getRun: () => new Promise<never>(() => {}) };
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    expect(await screen.findByText('Loading the run…')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '1. Order' })).toBeNull();
  });
});

describe('run panel link', () => {
  const runPanel = () => userEvent.click(screen.getByRole('link', { name: 'Run panel' }));
  const orderShown = async () => {
    expect(await screen.findByRole('heading', { name: '1. Order' })).toBeTruthy();
    expect(window.location.hash).not.toContain('run=');
  };

  it('opens a new order from an open run, which carries no separate link', async () => {
    const { store } = await open(fakeServer('accepted'));
    expect(screen.queryByRole('link', { name: 'New order' })).toBeNull();
    await runPanel();
    await orderShown();
    expect(store.getState().runId).toBeNull();
  });

  it.each(['Runs', 'Demo record'])('opens a new order, not the run left for %s', async (page) => {
    await open(fakeServer('accepted'));
    await userEvent.click(screen.getByRole('link', { name: page }));
    await waitFor(() => expect(screen.getByRole('link', { name: page }).getAttribute('aria-current')).toBe('page'));
    await runPanel();
    await orderShown();
  });

  it('leaves a run in progress untouched and reachable from the runs page', async () => {
    const run: RunSummary = { id: 'run-1', status: 'executing', component: 'button', createdAt: '2026-12-22T10:00:00.000Z', attempts: 1, cardHash: 'a'.repeat(64), active: true };
    const server = fakeServer('executing', { runs: [run] });
    await open(server);
    await runPanel();
    await orderShown();
    expect(server.calls).not.toContain('stop');
    await userEvent.click(screen.getByRole('link', { name: 'Runs' }));
    await userEvent.click(await screen.findByRole('link', { name: 'run-1' }));
    expect(await screen.findByRole('heading', { name: '3. Run' })).toBeTruthy();
  });
});

describe('seeded defect label', () => {
  const seeded = { ref: 'demo/defect', sha: 'd'.repeat(40) };
  const seededServer = { name: 'stub', followsInstructions: false, seededDefect: seeded };
  const label = () => screen.queryByTestId('seeded-defect');

  it('shows on the order and card screens while the server is in the mode', async () => {
    const client = fakeClient(fakeServer('draft', { executor: seededServer }));
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    expect((await screen.findByTestId('seeded-defect')).textContent).toContain('not an agent mistake');
    cleanup();
    await open(fakeServer('awaiting-approval', { executor: seededServer }));
    expect(await screen.findByTestId('seeded-defect')).toBeTruthy();
  });

  it.each(['executing', 'handed-to-human'] as const)('shows on a seeded run that is %s, on a server without the mode', async (status) => {
    await open(fakeServer(status, { run: { seededDefect: seeded } }));
    expect(label()).toBeTruthy();
  });

  it.each(['awaiting-approval', 'executing', 'handed-to-human'] as const)('does not show on an ordinary run that is %s', async (status) => {
    await open(fakeServer(status));
    await screen.findByRole('heading', { level: 2 });
    expect(label()).toBeNull();
  });

  it('marks only the seeded run in the history', async () => {
    const entry = { status: 'handed-to-human' as const, component: 'button', createdAt: '2026-12-22T10:00:00Z', attempts: 3, cardHash: 'a'.repeat(64), active: false };
    const server = fakeServer('draft', { runs: [{ ...entry, id: 'run-plain' }, { ...entry, id: 'run-seeded', seededDefect: true }] });
    window.location.hash = 'runs';
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    const rows = await screen.findAllByRole('row');
    expect(rows.filter((row) => row.textContent?.includes('Seeded defect')).map((row) => within(row).getByRole('link').textContent)).toEqual(['run-seeded']);
  });
});
