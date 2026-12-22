/** The default button type does not submit a surrounding form. */
import { CheckFailure, sel, pass, isActive } from '../../../lib/helpers.mjs';
import { IDS } from '../ids.mjs';

/** @type {import('../../../lib/helpers.mjs').BrowserCheck} */
export default {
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
    if (!box) throw new CheckFailure('Button has no layout box');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (await isActive(page, IDS.button)) await page.keyboard.press('Enter');
    const submits = await page.evaluate(() => window.__submits);
    if (submits !== 0) throw new CheckFailure(`Activating the button inside a form submitted it ${submits} time(s)`);
    return pass();
  },
};
