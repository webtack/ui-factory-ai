/** Keyboard: focus changes how the button looks. */
import { CheckFailure, sel, pass, tabTo } from '../../../lib/helpers.mjs';
import { IDS } from '../ids.mjs';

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

/** @type {import('../../../lib/helpers.mjs').BrowserCheck} */
export default {
  id: 'focus-visible',
  title: 'Keyboard focus is visible',
  async run({ page }) {
    const before = await styleSnapshot(page, IDS.button);
    if (!(await tabTo(page, IDS.button))) {
      throw new CheckFailure('Button was not reachable by Tab, so its focus style cannot be compared');
    }
    const after = await styleSnapshot(page, IDS.button);
    const changed = FOCUS_PROPS.filter((p) => before[p] !== after[p]);
    if (changed.length === 0) {
      throw new CheckFailure('Keyboard focus changed no outline, box-shadow or border property');
    }
    return pass();
  },
};
