/**
 * Shared building blocks of the acceptance checker.
 *
 * Every check receives a context and returns `{ status, reason }` or throws.
 * A thrown {@link CheckFailure} (or a Playwright timeout) means the check
 * `failed`; the runner turns any other error into an environment error.
 *
 * Component-specific checks live in `checker/components/<id>/checks.mjs` and
 * import the helpers exported here. This module also holds the checks that run
 * for every component (`build`, `a11y-scan`) and the id list of a whole run.
 *
 * Every check definition is written as `id: '<id>',` followed by `title: '<title>'` with plain string
 * literals: the factory controller cannot import this module, so it reads the check list from the source
 * with that exact shape (`factory/core/registry.ts`), so examples in comments must not repeat it.
 */
import AxeBuilder from '@axe-core/playwright';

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

/**
 * The build step, reported first in every run. It is not a browser check: the runner executes it
 * before the browser starts.
 *
 * @type {{id: string, title: string}}
 * @example
 * BUILD_CHECK.id; // 'build'
 */
export const BUILD_CHECK = {
  id: 'build',
  title: 'The project builds with npm run build',
};

/**
 * Browser checks that run for every component, after the component's own checks.
 *
 * @type {BrowserCheck[]}
 */
export const SHARED_BROWSER_CHECKS = [
  {
    id: 'a11y-scan',
    title: 'axe-core finds no serious or critical violations',
    async run({ page }) {
      const { violations } = await new AxeBuilder({ page }).analyze();
      const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      if (blocking.length > 0) {
        throw new CheckFailure(`axe-core violations: ${blocking.map((v) => `${v.id} (${v.impact})`).join(', ')}`);
      }
      return pass();
    },
  },
];

/**
 * Ids of every check of a run in report order: `build`, the component's checks, then the shared
 * browser checks. Checks that cannot execute are still listed (as `not-run`); nothing else is added.
 *
 * @param {BrowserCheck[]} componentChecks The selected component's checks.
 * @returns {string[]}
 * @example
 * checkIds(buttonChecks); // ['build', 'focus-reachable', ..., 'a11y-scan']
 */
export function checkIds(componentChecks) {
  return [BUILD_CHECK.id, ...componentChecks.map((c) => c.id), ...SHARED_BROWSER_CHECKS.map((c) => c.id)];
}

/**
 * Id and title of every check of a run in report order (the same order as {@link checkIds}).
 *
 * @param {BrowserCheck[]} componentChecks The selected component's checks.
 * @returns {{id: string, title: string}[]}
 * @example
 * checkList(buttonChecks)[0].id; // 'build'
 */
export function checkList(componentChecks) {
  return [BUILD_CHECK, ...componentChecks, ...SHARED_BROWSER_CHECKS].map(({ id, title }) => ({ id, title }));
}
