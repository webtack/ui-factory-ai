/**
 * Playwright settings shared by every browser check.
 *
 * The checker drives Chromium through the Playwright library from
 * `run.mjs`; this file is the single place where browser settings live, and it
 * is also a valid Playwright config for ad-hoc debugging.
 */
export default {
  use: {
    browserName: 'chromium',
    headless: true,
    viewport: { width: 800, height: 600 },
  },
  /** Per-action timeout (ms) for locators and key presses inside a check. */
  actionTimeout: 5000,
};
