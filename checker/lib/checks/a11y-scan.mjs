/** Shared check: automated accessibility scan of the demo page. It does not prove full accessibility. */
import AxeBuilder from '@axe-core/playwright';
import { CheckFailure, pass } from '../helpers.mjs';

/** @type {import('../helpers.mjs').BrowserCheck} */
export default {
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
};
