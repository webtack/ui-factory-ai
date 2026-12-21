import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * One flow through the three screens: order, approve, run (attempt 1 is rejected, attempt 2 passes),
 * result, human acceptance. The stub executor calls no model; the checker is scripted.
 */
test('order, approve, rejected attempt, passing attempt, accept', async ({ page }) => {
  const { digest } = JSON.parse(readFileSync(process.env.E2E_STATE!, 'utf8')) as { digest: string };
  // The order is submitted without a digest: the controller computes it from the snapshot of HEAD.
  await page.goto('/');

  // Screen 1: the order is a component and its params; there is no free text. The component comes from the controller's list.
  await expect(page.getByLabel('Component')).toHaveValue('button');
  await expect(page.getByLabel('Component').locator('option')).toHaveText(['Button']);
  await expect(page.getByLabel('What should be built?')).toHaveCount(0);
  await expect(page.getByLabel('Stack')).toHaveCount(0);
  // The checks the checker will run for the component are shown read-only before the run is created.
  const checkList = page.getByRole('list', { name: 'Checks that will verify the result' });
  await expect(checkList).toContainText('build');
  await expect(checkList).toContainText('focus-reachable');
  await expect(checkList).toContainText('a11y-scan');

  // The parameters are pre-filled with the defaults; this order sets a text and colours, and a low-contrast pair warns.
  await expect(page.getByLabel('Text', { exact: true })).toHaveValue('Зберегти');
  await expect(page.getByLabel('Background colour').locator('option')).toHaveText(['White', 'Navy', 'Red', 'Yellow']);
  await expect(page.getByLabel('Size').locator('option')).toHaveText(['Small', 'Normal', 'Extra large']);
  await page.getByLabel('Text', { exact: true }).fill('Pay');
  await page.getByLabel('Background colour').selectOption('yellow');
  await expect(page.getByTestId('contrast-warning')).toContainText('the checker decides');
  await expect(page.getByRole('button', { name: 'Create run' })).toBeEnabled();
  await page.getByLabel('Background colour').selectOption('red');
  await expect(page.getByTestId('contrast-warning')).toHaveCount(0);
  await page.getByLabel('Size').selectOption('xl');
  await page.getByRole('button', { name: 'Create run' }).click();
  await expect(page.getByText('Not approved')).toBeVisible();
  // The card shown for approval carries the ordered params.
  await expect(page.getByLabel('Text', { exact: true })).toHaveValue('Pay');
  await expect(page.getByLabel('Background colour')).toHaveValue('red');
  await expect(page.getByLabel('Size')).toHaveValue('xl');
  const runId = new URL(page.url()).hash.slice('#run='.length);
  const created = (await (await page.request.get(`/runs/${runId}`)).json()) as { card: { params: Record<string, string> } };
  expect(created.card.params).toEqual({ text: 'Pay', background: 'red', color: 'white', size: 'xl' });
  await expect(page.getByTestId('card-component')).toContainText('Button');
  // The card carries the same checks, and they are not editable.
  await expect(page.getByRole('list', { name: 'Checks that will verify the result' })).toContainText('focus-reachable');
  await expect(page.getByTestId('checker-digest')).toContainText(digest.slice(0, 12));
  await expect(page.getByTestId('checker-digest')).toContainText('automatic');
  await page.getByRole('button', { name: 'Approve and run' }).click();

  // Screen 2 (may be short-lived with the stub), then screen 3 once attempt 2 passed.
  await expect(page.getByRole('heading', { name: '3. Result' })).toBeVisible({ timeout: 45_000 });
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('Checks passed, awaiting human acceptance');
  await expect(page.getByTestId('verdict')).not.toContainText(/published|accepted/i);

  // The checks table has no visual-reference row.
  await expect(page.getByRole('row', { name: /focus-reachable/ })).toContainText('passed');
  await expect(page.getByRole('row', { name: /visual-reference/ })).toHaveCount(0);
  await expect(page.getByText(/3 passed, 0 failed, 0 not run/)).toBeVisible();

  // The built component is shown first, with its source file; the checker's removed files are not changes.
  await expect(page.getByTitle('Component preview')).toBeVisible();
  await expect(page.getByTestId('component-source')).toHaveText('src/button/Button.tsx');
  const changed = page.getByRole('list', { name: 'Changed files' });
  await expect(changed).toContainText('dist/index.html');
  await expect(changed).not.toContainText('checker/');

  // The full diff and the evidence links are collapsed under "Technical details" until the user opens it.
  await expect(page.getByText('Technical details')).toBeVisible();
  await expect(page.getByLabel('Diff')).toBeHidden();
  await expect(page.getByRole('link', { name: 'report.md' })).toBeHidden();
  await page.getByText('Technical details').click();
  await expect(page.getByLabel('Diff')).toBeVisible();
  await expect(page.getByRole('link', { name: 'report.md' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'checker.log' })).toBeVisible();
  await expect(page.getByTestId('sha')).toHaveText(/^[0-9a-f]{40}$/);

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
});

/** When the supported components cannot be read, the panel shows an error and creates no run. */
test('components that cannot be loaded block the order', async ({ page }) => {
  await page.route('**/components', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"controller down"}' }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('controller down');
  await expect(page.getByRole('button', { name: 'Create run' })).toBeDisabled();
});
