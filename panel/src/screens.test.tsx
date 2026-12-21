import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Check, RunEvent, Status } from './api.ts';
import { App } from './App.tsx';
import { attempt, BUTTON_COMPONENT, fakeClient, fakeServer, type FakeServer } from './fake.ts';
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
    expect(await screen.findByRole('heading', { name: '2. Run' })).toBeTruthy();
  });

  it('shows the requirement card with its behaviour, constraints and criteria', async () => {
    await open(fakeServer('awaiting-approval'));
    expect((screen.getByLabelText(/Behaviour, constraints/) as HTMLTextAreaElement).value).toBe('Is a native button\nWorks with Enter and Space');
  });

  it('an edit voids the approval: the card shows as not approved and must be approved again', async () => {
    const server = fakeServer('approved', { run: { approval: { cardHash: 'a'.repeat(64), approvedAt: 'x' } } });
    await open(server);
    expect(screen.getByText('Approved')).toBeTruthy();

    const title = screen.getByLabelText('Card title');
    await userEvent.clear(title);
    await userEvent.type(title, 'Save button v2');
    // Unsaved edits cannot be approved or run.
    expect((screen.getByRole('button', { name: 'Approve and run' }) as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Save card changes' }));
    expect(await screen.findByText('Not approved')).toBeTruthy();
    expect(server.calls).toContain('editCard Save button v2');
    expect(server.calls).not.toContain('start');

    await userEvent.click(screen.getByRole('button', { name: 'Approve and run' }));
    await waitFor(() => expect(server.calls.slice(-2)).toEqual(['approve hash-of-Save button v2', 'start']));
  });

  it('starts a new order with a hand-written card', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await waitFor(() => expect((screen.getByLabelText('Component') as HTMLSelectElement).value).toBe('button'));
    await userEvent.type(screen.getByLabelText('What should be built?'), 'Save button');
    await userEvent.click(screen.getByLabelText(/I write the requirement card myself/));
    await userEvent.type(screen.getByLabelText('Card title'), 'Save');
    await userEvent.type(screen.getByLabelText(/Behaviour, constraints/), 'Is a button');
    await userEvent.click(screen.getByRole('button', { name: 'Create run with this card' }));
    await waitFor(() => expect(server.calls[0]).toContain('createRun'));
    expect(server.calls[0]).not.toContain('checkerDigest');
    expect(screen.queryByLabelText(/checker digest/i)).toBeNull();
    expect(server.calls[0]).toContain('"component":"button"');
    expect(server.calls[0]).toContain('"requirements":["Is a button"]');
    expect(server.calls[0]).toContain('Stack: React + TypeScript (Vite)');
  });

  it('offers only the supported components and preselects the only one', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    const select = (await screen.findByRole('option', { name: 'Button' })).closest('select') as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual(['Button']);
    expect(select.value).toBe('button');
    expect(screen.queryByLabelText('Card title')).toBeNull();
  });

  it('asks to choose when several components are supported and sends the choice', async () => {
    const server = fakeServer('draft', { components: [BUTTON_COMPONENT, { id: 'toggle', label: 'Toggle switch', declaration: { params: {}, palettes: {}, sizes: [] } }] });
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await screen.findByRole('option', { name: 'Toggle switch' });
    await userEvent.type(screen.getByLabelText('What should be built?'), 'A toggle');
    const create = screen.getByRole('button', { name: 'Draft the card' }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText('Component'), 'toggle');
    await userEvent.click(create);
    await waitFor(() => expect(server.calls.at(-1)).toContain('"component":"toggle"'));
  });

  it('offers the declared parameters pre-filled with the defaults and puts them on the created card', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    const text = (await screen.findByLabelText('Text')) as HTMLInputElement;
    expect(text.value).toBe('Зберегти');
    const options = (name: string) => [...(screen.getByLabelText(name) as HTMLSelectElement).options].map((o) => o.value);
    expect(options('Background colour')).toEqual(['white', 'navy', 'red', 'yellow']);
    expect(options('Text colour')).toEqual(['white', 'navy', 'red', 'yellow']);
    expect(options('Size')).toEqual(['small', 'normal', 'xl']);
    expect((screen.getByLabelText('Background colour') as HTMLSelectElement).value).toBe('navy');
    expect((screen.getByLabelText('Text colour') as HTMLSelectElement).value).toBe('white');
    expect((screen.getByLabelText('Size') as HTMLSelectElement).value).toBe('normal');

    await userEvent.type(screen.getByLabelText('What should be built?'), 'A pay button');
    await userEvent.clear(text);
    await userEvent.type(text, 'Pay');
    await userEvent.selectOptions(screen.getByLabelText('Size'), 'xl');
    await userEvent.click(screen.getByRole('button', { name: 'Draft the card' }));
    await waitFor(() => expect(server.calls[0]).toContain('createRun'));
    expect(JSON.parse(server.calls[0].slice('createRun '.length)).params).toEqual({ text: 'Pay', background: 'navy', color: 'white', size: 'xl' });
  });

  it('warns about a low-contrast pair without blocking the order, and not about a readable one', async () => {
    const server = fakeServer('draft');
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    await screen.findByLabelText('Text');
    expect(screen.queryByTestId('contrast-warning')).toBeNull();
    await userEvent.type(screen.getByLabelText('What should be built?'), 'A button');
    await userEvent.selectOptions(screen.getByLabelText('Background colour'), 'yellow');
    const warning = screen.getByTestId('contrast-warning');
    expect(warning.textContent).toMatch(/Low contrast.*1\.\d:1.*the checker decides/);
    expect((screen.getByRole('button', { name: 'Draft the card' }) as HTMLButtonElement).disabled).toBe(false);
    await userEvent.selectOptions(screen.getByLabelText('Background colour'), 'red');
    expect(screen.queryByTestId('contrast-warning')).toBeNull();
  });

  it('shows the params of the card and editing them voids the approval', async () => {
    const params = { text: 'Pay', background: 'navy', color: 'white', size: 'xl' };
    const server = fakeServer('approved', { run: { card: { title: 'Pay', component: 'button', requirements: ['r'], params }, approval: { cardHash: 'a'.repeat(64), approvedAt: 'x' } } });
    await open(server);
    expect((await screen.findByLabelText('Text') as HTMLInputElement).value).toBe('Pay');
    expect((screen.getByLabelText('Size') as HTMLSelectElement).value).toBe('xl');
    expect(screen.getByText('Approved')).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Background colour'), 'red');
    expect((screen.getByRole('button', { name: 'Approve and run' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Save card changes' }));
    expect(await screen.findByText('Not approved')).toBeTruthy();
    expect(server.run.card.params).toEqual({ ...params, background: 'red' });
  });

  it('a card without params is not dirty: the controls show the defaults', async () => {
    await open(fakeServer('awaiting-approval'));
    expect(((await screen.findByLabelText('Text')) as HTMLInputElement).value).toBe('Зберегти');
    expect((screen.getByRole('button', { name: 'Save card changes' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows an error and blocks creating a run when the components cannot be loaded', async () => {
    const server = fakeServer('draft', { componentsError: 'connection refused' });
    const client = fakeClient(server);
    render(<App client={client} store={new RunStore({ client, openStream: noStream })} />);
    expect((await screen.findByRole('alert')).textContent).toContain('connection refused');
    await userEvent.type(screen.getByLabelText('What should be built?'), 'A button');
    expect((screen.getByRole('button', { name: 'Draft the card' }) as HTMLButtonElement).disabled).toBe(true);
    expect(server.calls.some((c) => c.startsWith('createRun'))).toBe(false);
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
  { id: 'visual-reference', status: 'not-run', reason: 'No visual reference image was provided' },
];

describe('result screen', () => {
  const sha = 'f'.repeat(40);
  const green = () => fakeServer('passed-awaiting-human', { run: { attempts: [attempt(1, sha)] }, checks, diff: 'diff --git a/x b/x' });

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
    await open(green());
    const row = screen.getByRole('row', { name: /visual-reference/ });
    expect(within(row).getByText('not run')).toBeTruthy();
    expect(screen.getByText(/2 passed, 0 failed, 1 not run/)).toBeTruthy();
  });

  it('shows the verified SHA, the diff and the evidence links', async () => {
    await open(green());
    expect(screen.getByTestId('sha').textContent).toBe(sha);
    expect((await screen.findByLabelText('Diff')).textContent).toBe('diff --git a/x b/x');
    expect(screen.getByRole('link', { name: 'report.md' }).getAttribute('href')).toBe('/runs/run-1/attempts/1/evidence/report.md');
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

  it('a run without a report says so instead of showing an empty pass', async () => {
    await open(fakeServer('environment-error'));
    expect(screen.getByText('No checker report is available for this run.')).toBeTruthy();
    expect(screen.getByText('No commit was verified.')).toBeTruthy();
  });
});
