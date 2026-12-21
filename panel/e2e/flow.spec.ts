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

  // Screen 1: order with a hand-written card. The component comes from the controller's list.
  await expect(page.getByLabel('Component')).toHaveValue('button');
  await expect(page.getByLabel('Component').locator('option')).toHaveText(['Save button']);
  await page.getByLabel('What should be built?').fill('An accessible Save button');
  await page.getByLabel(/I write the requirement card myself/).check();
  await page.getByLabel('Card title').fill('Accessible Save button');
  await page.getByLabel(/Behaviour, constraints/).fill('Is a native button\nReachable with Tab');
  await page.getByRole('button', { name: 'Create run with this card' }).click();
  await expect(page.getByText('Not approved')).toBeVisible();
  await expect(page.getByTestId('card-component')).toContainText('button');
  await expect(page.getByTestId('checker-digest')).toContainText(digest.slice(0, 12));
  await expect(page.getByTestId('checker-digest')).toContainText('automatic');
  await page.getByRole('button', { name: 'Approve and run' }).click();

  // Screen 2 (may be short-lived with the stub), then screen 3 once attempt 2 passed.
  await expect(page.getByRole('heading', { name: '3. Result' })).toBeVisible({ timeout: 45_000 });
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('Checks passed, awaiting human acceptance');
  await expect(page.getByTestId('verdict')).not.toContainText(/published|accepted/i);

  // The checks table: the visual reference was not run, and is not shown as passed.
  const visual = page.getByRole('row', { name: /visual-reference/ });
  await expect(visual).toContainText('not run');
  await expect(page.getByRole('row', { name: /focus-reachable/ })).toContainText('passed');
  await expect(page.getByText(/2 passed, 0 failed, 1 not run/)).toBeVisible();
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
  await page.getByLabel('What should be built?').fill('An accessible Save button');
  await expect(page.getByRole('button', { name: 'Draft the card' })).toBeDisabled();
});
