# Proposal

## Why

Every run stays in `runs/`, but the panel only shows the run whose id is in the URL. Once the user presses "New order", an earlier run is reachable only by finding its id on disk, so runs still waiting for a human decision are easy to lose.

## What Changes

- A new panel page, `Runs`, linked in the header next to `Run panel` and `Demo record`, lists the runs found in the runs directory, newest first: start time, id, component, instruction, number of attempts and status.
- Selecting a run opens it on the existing screens (`#run=<id>`) with the same actions they offer today (approve and run, stop, accept, decline). There is no separate read-only view.
- A run whose stored status says it is in progress, but which this server is not executing, is marked as such in the list.
- A run whose record cannot be read is listed as unreadable and does not break the list.
- While a selected run is loading, the panel shows a loading message instead of the empty order form.
- `GET /runs` returns, per run, the data the list needs (creation time, instruction, whether this server is executing it) in addition to what it returns today.

Out of scope: filters, search, pagination, deleting runs, and any change to the run screen of an interrupted run.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: adds the run history page and opening a run from it.
- `factory-run-control`: adds the requirement for what the run list reports, including unreadable records and whether the run is being executed.

## Impact

- `factory/api.ts` (`GET /runs`), with `factory/api.test.ts`.
- `panel/src/`: `App.tsx`, `api.ts`, `fake.ts`, a new runs screen, styles, tests; `panel/e2e/flow.spec.ts`.
- `docs/panel.md`, `docs/factory.md`.
- No new dependencies. The run record format and the checker do not change.
