/**
 * Generic helpers of the acceptance checker, imported by the check files.
 *
 * Every check receives a context and returns `{ status, reason }` or throws.
 * A thrown {@link CheckFailure} (or a Playwright timeout) means the check
 * `failed`; the runner turns any other error into an environment error.
 */

/** Upper bound of `Tab` presses while looking for an element. */
export const MAX_TABS = 20;

/** Thrown by a check body when the behaviour under test is wrong. */
export class CheckFailure extends Error {}

/**
 * CSS selector of an element by its `data-testid`.
 *
 * @param {string} id Test id.
 * @returns {string}
 * @example
 * sel('save-button'); // '[data-testid="save-button"]'
 */
export const sel = (id) => `[data-testid="${id}"]`;

/** The result of a check that found nothing wrong. */
export const pass = () => ({ status: 'passed', reason: null });

/** Whether the element with this test id is `document.activeElement`. */
export const isActive = (page, id) =>
  page.evaluate((s) => document.activeElement === document.querySelector(s), sel(id));

/**
 * Presses `Tab` until the element is the active element.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} id Test id of the element to reach.
 * @returns {Promise<boolean>} Whether it became active within {@link MAX_TABS} presses.
 */
export async function tabTo(page, id) {
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press('Tab');
    if (await isActive(page, id)) return true;
  }
  return false;
}

/**
 * Reads the integer shown by a counter element.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} id Test id of the counter.
 * @returns {Promise<number>}
 * @throws {CheckFailure} When the counter text is not an integer.
 */
export async function readCounter(page, id) {
  const text = await page.locator(sel(id)).textContent({ timeout: 2000 });
  const value = Number(text?.trim());
  if (!Number.isInteger(value)) throw new CheckFailure(`Counter "${id}" does not hold an integer: "${text}"`);
  return value;
}

/**
 * Definition of one browser check. `run(ctx)` gets `{ page }` where `page` is
 * a fresh page already opened on the demo URL.
 *
 * @typedef {{id: string, title: string, run: (ctx: {page: import('@playwright/test').Page}) => Promise<{status: string, reason: string|null}>}} BrowserCheck
 */
