import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * One flow through the three screens: order, approve, run (attempt 1 is rejected, attempt 2 passes),
 * result, human acceptance. The scripted executor calls no model; the checker is scripted.
 */
test('order, approve, rejected attempt, passing attempt, accept', async ({ page }) => {
  const { digest } = JSON.parse(readFileSync(process.env.E2E_STATE!, 'utf8')) as { digest: string };
  // The order is submitted without a digest: the controller computes it from the snapshot of HEAD.
  await page.goto('/');

  // Screen 1: the order is a component and one free-text instruction. The component comes from the controller's list.
  await expect(page.getByLabel('Component')).toHaveValue('button');
  await expect(page.getByLabel('Component').locator('option')).toHaveText(['Button']);
  await expect(page.getByLabel('What should be built?')).toHaveCount(0);
  await expect(page.getByLabel('Stack')).toHaveCount(0);
  // No check list and no parameter controls on the order.
  const checkList = page.getByRole('list', { name: 'Checks that will verify the result' });
  await expect(checkList).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(1);
  await expect(page.getByTestId('executor')).toContainText('scripted');
  await page.getByLabel('Instruction (optional)').fill('Label it Pay');
  await page.getByRole('button', { name: 'Create run' }).click();
  await expect(page.getByText('Not approved')).toBeVisible();
  // Screen 2: the card shown for approval carries the instruction.
  await expect(page.getByRole('heading', { name: '2. Requirement card' })).toBeVisible();
  await expect(page.getByLabel('Instruction (optional)')).toHaveValue('Label it Pay');
  const runId = new URL(page.url()).hash.slice('#run='.length);
  const created = (await (await page.request.get(`/runs/${runId}`)).json()) as { card: { instruction: string } };
  expect(created.card.instruction).toBe('Label it Pay');
  await expect(page.getByTestId('card-component')).toContainText('Button');
  // The card lists the checks, and they are not editable.
  await expect(checkList).toContainText('build');
  await expect(checkList).toContainText('focus-reachable');
  await expect(checkList).toContainText('a11y-scan');
  await expect(page.getByTestId('checker-digest')).toContainText(digest.slice(0, 12));
  await expect(page.getByTestId('checker-digest')).toContainText('automatic');
  await page.getByRole('button', { name: 'Approve and run' }).click();

  // Screen 3 (may be short-lived with the stub), then screen 4 once attempt 2 passed.
  await expect(page.getByRole('heading', { name: '4. Result' })).toBeVisible({ timeout: 45_000 });
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('Checks passed, awaiting human acceptance');
  await expect(page.getByTestId('verdict')).not.toContainText(/published|accepted/i);

  // A table per attempt and the comparison; there is no visual-reference row.
  const row = (table: string) => page.getByRole('table', { name: table }).getByRole('row', { name: /focus-reachable/ });
  await expect(row('Attempt 1')).toContainText('failed');
  await expect(row('Attempt 2')).toContainText('passed');
  await expect(row('Change between attempts')).toContainText('fixed');
  await expect(page.getByRole('row', { name: /visual-reference/ })).toHaveCount(0);
  await expect(page.getByText(/3 passed, 0 failed, 0 not run/)).toBeVisible();

  // The file of a check opens its code, under the panel's content security policy, and Escape closes it.
  const violations: string[] = [];
  page.on('console', (message) => { if (/content security policy/i.test(message.text())) violations.push(message.text()); });
  // The drawer lies over the page: on a wide screen the content behind it does not move or resize.
  const main = page.getByRole('main');
  const fileButton = page.getByRole('button', { name: /code of focus-reachable in attempt 2/ });
  await fileButton.scrollIntoViewIfNeeded();
  const before = await main.boundingBox();
  await fileButton.click();
  const drawer = page.getByRole('dialog', { name: 'Check focus-reachable' });
  await expect(drawer).toBeVisible();
  const after = await main.boundingBox();
  expect([after?.x, after?.width]).toEqual([before?.x, before?.width]);
  // Wide enough that a drawer beside the page would have shifted it, and the drawer overlaps the content.
  expect(page.viewportSize()!.width).toBeGreaterThanOrEqual(1200);
  expect((await drawer.boundingBox())!.x).toBeLessThan(after!.x + after!.width);
  await expect(drawer.getByText('checker/components/button/checks/focus-reachable.mjs')).toBeVisible();
  await expect(drawer.locator('.line', { hasText: /^\s*id: / })).toHaveCount(1);
  await expect(drawer.locator('.line', { hasText: /^\s*id: / })).toContainText("id: 'focus-reachable'");
  await expect(drawer.locator('.line span[style]').first()).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  // A click on the dimmed page beside the drawer closes it as well.
  await fileButton.click();
  await expect(page.getByTestId('backdrop')).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(drawer).toHaveCount(0);
  expect(violations).toEqual([]);

  // The built component is shown with its folder; no source path, list of changes or diff.
  await expect(page.getByTitle('Component preview')).toBeVisible();
  await expect(page.getByTestId('component-folder')).toContainText(`${runId}/component/`);
  await expect(page.getByRole('list', { name: 'Component files' })).toContainText('Button.tsx');
  await expect(page.getByTestId('component-source')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Changed files' })).toHaveCount(0);
  // A diff is shown only when the person opens one.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText(/Changed by the executor|Technical details/)).toHaveCount(0);
  // The scripted executor is the stub class, so nothing was spent.
  await expect(page.getByTestId('cost-total')).toContainText('No model was called');

  // The instruction is shown next to the decision, as something no check verified.
  await expect(page.getByTestId('instruction')).toHaveText('Label it Pay');
  await expect(page.getByText(/No automated check verified this instruction/)).toBeVisible();

  // The evidence and the diff of each attempt open in the drawer.
  await page.getByRole('button', { name: 'report.md of attempt 1' }).click();
  await expect(page.getByRole('dialog', { name: 'Attempt 1: report.md' })).toContainText('verdict: failed');
  // The overlay takes the clicks, so the drawer is closed before the next file is opened.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Show diff of attempt 2' }).click();
  await expect(page.getByRole('dialog', { name: 'Attempt 2: code diff' })).toContainText('+attempt 2');
  await expect(page.getByRole('button', { name: 'checker.log of attempt 2' })).toBeVisible();
  await expect(page.getByTestId('sha')).toHaveText(/^[0-9a-f]{40}$/);

  // An edited file opens whole, as a diff against the previous attempt. The scripted executor reports no file
  // actions, so the drawer itself is covered by the component tests; here the record behind it is read.
  const whole = await page.request.get(`/runs/${runId}/attempts/2/evidence/full.patch`);
  expect(await whole.text()).toContain('+attempt 2');

  // Attempt 1 was rejected by the checker, so the verified result is the fix attempt 2.
  await expect(page.getByRole('heading', { name: 'Checks (attempt 2)' })).toBeVisible();
  const events = await page.request.get(`/runs/${new URL(page.url()).hash.slice('#run='.length)}/events`);
  const log = ((await events.json()) as { events: { type: string; data: Record<string, string> }[] }).events;
  expect(log.filter((e) => e.type === 'check-result' && e.data.status === 'failed').map((e) => e.data.check)).toEqual(['focus-reachable']);

  // Reload keeps following the same run (the run id is in the URL).
  await page.reload();
  await expect(page.getByTestId('verdict')).toContainText('awaiting human acceptance');

  // Neither choice is preselected; only the explicit click records the decision.
  await expect(page.getByRole('button', { name: 'Accept' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Decline' })).toBeEnabled();
  await page.getByRole('button', { name: 'Accept' }).click();
  await expect(verdict).toContainText('Accepted by a human');

  // The instruction is now marked with the decision, also after a reload.
  const accepted = page.getByRole('region', { name: 'Instruction, accepted by you' });
  await expect(accepted).toContainText('No automated check verified it.');
  await expect(accepted).not.toContainText('before accepting');
  await page.reload();
  await expect(accepted).toContainText('You accepted the component with this instruction.');

  // The run is found again on the history page and opens with its recorded decision.
  await page.getByRole('link', { name: 'Runs' }).click();
  const listed = page.getByRole('table', { name: 'Runs' }).getByRole('row', { name: new RegExp(runId) });
  await expect(listed).toContainText('Accepted by a human');
  await expect(listed).toContainText('Label it Pay');
  await listed.getByRole('link', { name: runId }).click();
  await expect(verdict).toContainText('Accepted by a human');
  await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(0);
});

/** When the supported components cannot be read, the panel shows an error and creates no run. */
test('components that cannot be loaded block the order', async ({ page }) => {
  await page.route('**/components', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"controller down"}' }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('controller down');
  await expect(page.getByRole('button', { name: 'Create run' })).toBeDisabled();
});
