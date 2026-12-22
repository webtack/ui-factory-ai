/** Keyboard: the button is in the Tab order. */
import { CheckFailure, MAX_TABS, pass, tabTo } from '../../../lib/helpers.mjs';
import { IDS } from '../ids.mjs';

/** @type {import('../../../lib/helpers.mjs').BrowserCheck} */
export default {
  id: 'focus-reachable',
  title: 'Button can be reached with Tab',
  async run({ page }) {
    if (!(await tabTo(page, IDS.button))) {
      throw new CheckFailure(`Button was not reachable by Tab within ${MAX_TABS} presses`);
    }
    return pass();
  },
};
