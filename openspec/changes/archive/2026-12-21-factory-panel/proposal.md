# Proposal

## Why

`docs/goal.md` describes a small web panel with three screens so a person can order a component, watch the run and judge the result, instead of reading logs. The controller already exposes a local API (`factory-controller`); the panel is a thin client over it and must make the key honesty rules visible: approval is explicit, "not run" is not "passed", and a green run still waits for a human.

## What Changes

- Add `panel/`, a React + TypeScript single-page app served by the controller.
- Screen 1, order: free-text request, stack selection, optional reference upload, requirement card review and the "Approve and run" action.
- Screen 2, run: current stage, attempt number and limit, live preview of the component, check results as events, stop button.
- Screen 3, result: verdict, per-check table with `passed` / `failed` / `not-run`, diff, checked SHA, link to evidence, and the human accept or decline decision.

## Capabilities

### New Capabilities
- `factory-panel`: what the three screens show and which actions they allow, including honest status wording.

### Modified Capabilities

## Impact

- New code in `panel/`; the controller serves its build output.
- Depends on the API of `factory-run-control`. The panel needs a few read-only additions, decided with the owner at apply time: static serving of the panel build, `GET /runs/:id/attempts/:n/diff` and `.../evidence/:file`, a `check-result` event per check, and a separate loopback preview server (`previewPort`) serving the demo build captured per attempt. No write endpoint is added.
- `panel/` is an npm workspace (`"workspaces": ["panel"]` in the root `package.json`), so the lockfile and the checker digest change and need a new approval.
- Reference upload is not implemented (the checker has no reference input; the visual check stays `not-run`).
- New dependencies: React Router is not needed (three views, one state); Vitest + Testing Library for component tests; Playwright for one end-to-end run against the stub executor.
- New docs: `docs/panel.md`.
