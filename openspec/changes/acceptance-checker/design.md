# Design

## Context

The checker must verify real keyboard behaviour, which jsdom cannot do, so it needs a real browser. It tests the demo page contract from `accessible-button` (`data-testid` values) and must be runnable from a read-only snapshot (see `checker-isolation`), so it cannot depend on files outside its own directory except the target it verifies.

## Goals / Non-Goals

**Goals:**
- Deterministic code-based verdicts with explicit failure reasons per check.
- A report that separates "check failed" from "checker could not run".

**Non-Goals:**
- Proving full accessibility (reports say so explicitly).
- Visual regression without a reference; cross-browser matrix (Chromium only).
- Judging code quality with a model.

## Decisions

- **Self-contained `checker/` package** with its own `package.json`, so a snapshot of that directory plus `npm ci` is enough to run it.
- **CLI:** `node checker/run.mjs --target <dir> [--dist <dir>] [--out <dir>]`; root script `check:acceptance` calls it. `--dist` serves a prebuilt directory and skips the build (used by self-tests and fixtures).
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
