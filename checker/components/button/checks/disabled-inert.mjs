/** A disabled button neither activates nor takes focus. */
import { CheckFailure, MAX_TABS, sel, pass, isActive, readCounter } from '../../../lib/helpers.mjs';
import { IDS } from '../ids.mjs';

/** @type {import('../../../lib/helpers.mjs').BrowserCheck} */
export default {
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
};
