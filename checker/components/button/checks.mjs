/**
 * The browser checks of the `button` component (the Save button).
 *
 * They use the `data-testid` values of the demo page contract (see
 * `docs/button.md`). Shared helpers come from `checker/lib/checks.mjs`.
 */
import { CheckFailure, MAX_TABS, sel, pass, isActive, tabTo, readCounter } from '../../lib/checks.mjs';

/** Test ids of the demo page contract (see `docs/button.md`). */
export const IDS = {
  button: 'save-button',
  counter: 'save-counter',
  disabledButton: 'save-button-disabled',
  disabledCounter: 'disabled-counter',
};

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
 * Save-button checks in report order. `run(ctx)` gets `{ page }` where `page`
 * is a fresh page already opened on the demo URL.
 *
 * @type {import('../../lib/checks.mjs').BrowserCheck[]}
 */
export const CHECKS = [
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
];
