/**
 * The checks that run for every component (`build`, `a11y-scan`) and the id list of a whole run.
 *
 * Every check, shared or of a component, has its own file named by its id; this module and
 * `checker/components/<id>/checks.mjs` only import those files and set their order. The factory controller
 * cannot import checker modules, so it follows these imports and arrays in the source text
 * (`factory/core/registry.ts`): keep the `import name from './checks/<id>.mjs';` form and list only imported
 * names in the array.
 */
import BUILD_CHECK from './checks/build.mjs';
import a11yScan from './checks/a11y-scan.mjs';

export { BUILD_CHECK };

/**
 * Browser checks that run for every component, after the component's own checks.
 *
 * @type {import('./helpers.mjs').BrowserCheck[]}
 */
export const SHARED_BROWSER_CHECKS = [a11yScan];

/**
 * Ids of every check of a run in report order: `build`, the component's checks, then the shared
 * browser checks. Checks that cannot execute are still listed (as `not-run`); nothing else is added.
 *
 * @param {import('./helpers.mjs').BrowserCheck[]} componentChecks The selected component's checks.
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
 * @param {import('./helpers.mjs').BrowserCheck[]} componentChecks The selected component's checks.
 * @returns {{id: string, title: string}[]}
 * @example
 * checkList(buttonChecks)[0].id; // 'build'
 */
export function checkList(componentChecks) {
  return [BUILD_CHECK, ...componentChecks, ...SHARED_BROWSER_CHECKS].map(({ id, title }) => ({ id, title }));
}
