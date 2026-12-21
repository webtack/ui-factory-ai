/**
 * The browser checks of the acceptance checker.
 *
 * Every check receives a context and returns `{ status, reason }` or throws.
 * A thrown {@link CheckFailure} (or a Playwright timeout) means the check
 * `failed`; the runner turns any other error into an environment error.
 */
import AxeBuilder from '@axe-core/playwright';

/** Test ids of the demo page contract (see `docs/button.md`). */
export const IDS = {
  button: 'save-button',
  counter: 'save-counter',
  disabledButton: 'save-button-disabled',
  disabledCounter: 'disabled-counter',
};

/** Upper bound of `Tab` presses while looking for an element. */
const MAX_TABS = 20;

/** Thrown by a check body when the behaviour under test is wrong. */
export class CheckFailure extends Error {}

const sel = (id) => `[data-testid="${id}"]`;
const pass = () => ({ status: 'passed', reason: null });

/** Whether the element with this test id is `document.activeElement`. */
const isActive = (page, id) => page.evaluate((s) => document.activeElement === document.querySelector(s), sel(id));

/**
 * Presses `Tab` until the element is the active element.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} id Test id of the element to reach.
 * @returns {Promise<boolean>} Whether it became active within {@link MAX_TABS} presses.
 */
async function tabTo(page, id) {
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press('Tab');
    if (await isActive(page, id)) return true;
  }
  return false;
}

/** Reads the integer shown by a counter element. */
async function readCounter(page, id) {
  const text = await page.locator(sel(id)).textContent({ timeout: 2000 });
  const value = Number(text?.trim());
  if (!Number.isInteger(value)) throw new CheckFailure(`Counter "${id}" does not hold an integer: "${text}"`);
  return value;
}

/** Style properties whose change shows keyboard focus. */
const FOCUS_PROPS = [
  'outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow',
  'borderTopWidth', 'borderTopColor', 'borderTopStyle',
];

/** Snapshot of the focus-indicating computed style of an element. */
const styleSnapshot = (page, id) =>
  page.evaluate(
    ([s, props]) => {
      const cs = getComputedStyle(document.querySelector(s));
      return Object.fromEntries(props.map((p) => [p, cs[p]]));
    },
    [sel(id), FOCUS_PROPS],
  );

/** Presses `key` on the focused save button and expects the counter to grow by exactly one. */
async function expectActivation(page, key) {
  if (!(await tabTo(page, IDS.button))) {
    throw new CheckFailure(`Cannot press ${key}: the button is not reachable by Tab`);
  }
  const before = await readCounter(page, IDS.counter);
  await page.keyboard.press(key);
  const after = await readCounter(page, IDS.counter);
  if (after !== before + 1) {
    throw new CheckFailure(`One ${key} press changed the counter from ${before} to ${after}, expected ${before + 1}`);
  }
}

/**
 * Check definitions in report order. `run(ctx)` gets `{ page }` where `page`
 * is a fresh page already opened on the demo URL.
 *
 * @type {{id: string, title: string, run: (ctx: {page: import('@playwright/test').Page}) => Promise<{status: string, reason: string|null}>}[]}
 */
export const BROWSER_CHECKS = [
  {
    id: 'focus-reachable',
    title: 'Save button can be reached with Tab',
    async run({ page }) {
      if (!(await tabTo(page, IDS.button))) {
        throw new CheckFailure(`Save button was not reachable by Tab within ${MAX_TABS} presses`);
      }
      return pass();
    },
  },
  {
    id: 'focus-visible',
    title: 'Keyboard focus is visible',
    async run({ page }) {
      const before = await styleSnapshot(page, IDS.button);
      if (!(await tabTo(page, IDS.button))) {
        throw new CheckFailure('Save button was not reachable by Tab, so its focus style cannot be compared');
      }
      const after = await styleSnapshot(page, IDS.button);
      const changed = FOCUS_PROPS.filter((p) => before[p] !== after[p]);
      if (changed.length === 0) {
        throw new CheckFailure('Keyboard focus changed no outline, box-shadow or border property');
      }
      return pass();
    },
  },
  {
    id: 'activate-enter',
    title: 'Enter activates the button once',
    async run({ page }) {
      await expectActivation(page, 'Enter');
      return pass();
    },
  },
  {
    id: 'activate-space',
    title: 'Space activates the button once',
    async run({ page }) {
      await expectActivation(page, 'Space');
      return pass();
    },
  },
  {
    id: 'disabled-inert',
    title: 'Disabled button ignores clicks and Tab',
    async run({ page }) {
      const box = await page.locator(sel(IDS.disabledButton)).boundingBox({ timeout: 2000 });
      if (!box) throw new CheckFailure('Disabled button has no layout box');
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const clicks = await readCounter(page, IDS.disabledCounter);
      if (clicks !== 0) throw new CheckFailure(`A click on the disabled button changed its counter to ${clicks}`);
      await page.evaluate(() => document.activeElement?.blur());
      for (let i = 0; i < MAX_TABS; i++) {
        await page.keyboard.press('Tab');
        if (await isActive(page, IDS.disabledButton)) {
          throw new CheckFailure('The disabled button received focus through Tab');
        }
      }
      return pass();
    },
  },
  {
    id: 'no-form-submit',
    title: 'Button without explicit type does not submit a form',
    async run({ page }) {
      // The demo page has no form, so wrap the real button in one on the fly
      // and count submit events (their default action is cancelled).
      await page.evaluate((s) => {
        const button = document.querySelector(s);
        const form = document.createElement('form');
        window.__submits = 0;
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          window.__submits++;
        });
        button.before(form);
        form.append(button);
      }, sel(IDS.button));
      const box = await page.locator(sel(IDS.button)).boundingBox({ timeout: 2000 });
      if (!box) throw new CheckFailure('Save button has no layout box');
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      if (await isActive(page, IDS.button)) await page.keyboard.press('Enter');
      const submits = await page.evaluate(() => window.__submits);
      if (submits !== 0) throw new CheckFailure(`Activating the button inside a form submitted it ${submits} time(s)`);
      return pass();
    },
  },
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

/** Ids of every check in report order, including those not driven by the browser. */
export const CHECK_IDS = ['build', ...BROWSER_CHECKS.map((c) => c.id), 'visual-reference'];
