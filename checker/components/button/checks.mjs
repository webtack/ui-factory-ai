/**
 * The browser checks of the `button` component. Each check has its own file in `checks/`, named by its id; this
 * file only imports them. They use the `data-testid` values of the demo page contract (`ids.mjs`).
 */
import focusReachable from './checks/focus-reachable.mjs';
import focusVisible from './checks/focus-visible.mjs';
import activateEnter from './checks/activate-enter.mjs';
import activateSpace from './checks/activate-space.mjs';
import disabledInert from './checks/disabled-inert.mjs';
import noFormSubmit from './checks/no-form-submit.mjs';

/**
 * Button checks in report order. `run(ctx)` gets `{ page }` where `page`
 * is a fresh page already opened on the demo URL.
 *
 * @type {import('../../lib/helpers.mjs').BrowserCheck[]}
 */
export const CHECKS = [
  focusReachable,
  focusVisible,
  activateEnter,
  activateSpace,
  disabledInert,
  noFormSubmit,
];
