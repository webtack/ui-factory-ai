# Proposal

## Why

"Done" from the executor agent is not acceptance. The factory needs an independent, code-based checker that decides whether a button build satisfies task UI-01 (`docs/project-card.md`), produces a report that can be tied to a commit, and catches the control defect: a button-looking element that works with the mouse but cannot be reached with `Tab`.

## What Changes

- Add `checker/`, a self-contained package with Playwright and axe-core that builds a target project, serves its static output and runs browser checks against the demo page contract from `accessible-button`.
- Add one acceptance command, `npm run check:acceptance`, with distinct exit codes for pass, check failure and environment error.
- Write a machine-readable and a human-readable report with per-check status (`passed`, `failed`, `not-run`), the verified commit SHA, the command and an honest statement of what automated checks do not prove.
- Add self-tests of the checker using two fixtures: a correct button and a `div` that imitates a button.

## Capabilities

### New Capabilities
- `acceptance-checker`: the checks, their pass/fail semantics, exit codes and the report format.

### Modified Capabilities

## Impact

- New directory `checker/` (own `package.json`, Playwright config, fixtures, self-tests).
- New root script `check:acceptance` delegating to the checker.
- New dependencies (inside `checker/` only): `@playwright/test`, `axe-core` (via `@axe-core/playwright`).
- New docs: `docs/checker.md`.
- Isolation of this directory from the executor is handled by `checker-isolation`, not here.
