/** Keyboard: one Space press is one activation. */
import { CheckFailure, pass, tabTo, readCounter } from '../../../lib/helpers.mjs';
import { IDS } from '../ids.mjs';

/** @type {import('../../../lib/helpers.mjs').BrowserCheck} */
export default {
  id: 'activate-space',
  title: 'Space activates the button once',
  async run({ page }) {
    if (!(await tabTo(page, IDS.button))) {
      throw new CheckFailure('Cannot press Space: the button is not reachable by Tab');
    }
    const before = await readCounter(page, IDS.counter);
    await page.keyboard.press('Space');
    const after = await readCounter(page, IDS.counter);
    if (after !== before + 1) {
      throw new CheckFailure(`One Space press changed the counter from ${before} to ${after}, expected ${before + 1}`);
    }
    return pass();
  },
};
