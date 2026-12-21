# Design

## Context

The checker must verify real keyboard behaviour, which jsdom cannot do, so it needs a real browser. It tests the demo page contract from `accessible-button` (`data-testid` values) and must be runnable from a read-only snapshot (see `checker-isolation`). The snapshot lives inside the controller's checkout, so Node resolves the checker's dependencies from the root `node_modules`; the checker reads nothing else outside its own directory except the target it verifies.

## Goals / Non-Goals

**Goals:**
- Deterministic code-based verdicts with explicit failure reasons per check.
- A report that separates "check failed" from "checker could not run".

**Non-Goals:**
- Proving full accessibility (reports say so explicitly).
- Visual regression without a reference; cross-browser matrix (Chromium only).
- Judging code quality with a model.

## Decisions

- **Shared root dependencies:** `@playwright/test` and `@axe-core/playwright` are root devDependencies; `checker/` has no `package.json`, lockfile or `node_modules` of its own. A snapshot of `checker/` placed under the checkout (for example `<repo>/.factory/snapshots/<sha>/checker/`) resolves them from the root `node_modules`. Protection of the checker, its lockfile and the installed dependency manifests is the integrity manifest of `checker-isolation`. Alternative rejected: a separate package with its own `node_modules`; it added a second install while the same-user executor could bypass `chmod` anyway, so the real protection is detection by hash.
- **CLI:** `node checker/run.mjs --target <dir> [--dist <dir>] [--out <dir>] [--browser-path <file>]`; root script `check:acceptance` calls it. `--dist` serves a prebuilt directory and skips the build (used by self-tests and fixtures).
- **Serving:** the checker runs the target's `npm run build`, then serves `dist/` with a tiny static server on a random port. It does not use the target's dev server.
- **Playwright Chromium, real key events** (`keyboard.press`) for Tab, Enter, Space; `page.mouse` for clicks.
- **Focus-visible detection** compares computed `outline`, `box-shadow` and `border` before and after keyboard focus.
- **Exit codes:** 0 / 1 / 2. Anything thrown outside a check body (launch failure, port, missing report dir) maps to 2; assertion failures inside a check map to `failed`.
- **Per-check isolation:** each check runs in a fresh page so one failure cannot cascade.
- **Self-tests** run the checker against `checker/fixtures/good-button` and `checker/fixtures/div-button` (prebuilt static pages) and assert the expected verdicts, including that the div fixture fails on `focus-reachable`.
- **Report SHA:** read with `git rev-parse HEAD` in the target plus a dirty flag; enforcement (refusing dirty runs) belongs to the controller.

## Risks / Trade-offs

- Flaky browser behaviour → fresh page per check, no timing sleeps, Playwright auto-waiting.
- Contract coupling to `data-testid` → covered by the `accessible-button` spec; a contract change requires a spec change.
- axe-core finds only a subset of problems → stated in every report.
- Shared dependencies are protected by detection only (same-user separation is not a sandbox) → hashes of the lockfile and of the installed checker dependencies are in the manifest; browser binaries, Node and the OS are outside it and stated as such.
