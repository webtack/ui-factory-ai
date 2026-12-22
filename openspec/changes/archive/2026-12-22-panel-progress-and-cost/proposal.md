# Proposal

## Why

A run with the `claude` executor is silent for its whole duration and records nothing about what it spent, so a person cannot tell whether the factory is working or what a run cost. The result screen also repeats information that the component folder already gives.

## What Changes

- The result screen no longer shows "Changed by the executor", the "Component source" line or the full diff. The evidence links (`report.md`, `report.json`, `checker.log`) stay. `diff.patch` is still recorded in the run directory and served by the API.
- The factory records per attempt what the executor reported as spent (estimated cost and tokens), or that it is unknown, or that no model was called.
- The run and result screens show the cost per attempt and in total next to the run budget, marked as an estimate.
- While the executor works, the factory emits events naming the file it reads, searches or edits. The agent's messages and file contents are not shown.
- The panel shows the stage of the run, an activity indicator and the time spent in the current stage, and shows that it is waiting when a button has sent a request.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: the result screen content changes; the run screen shows activity; cost is shown.
- `factory-run-control`: the factory reports executor activity during an attempt.
- `run-evidence`: each attempt records the executor's usage.

## Impact

- `factory/executors/`, `factory/core/process.ts`, `factory/controller.ts`: the `claude` executor switches to a streamed JSON output.
- `panel/src/` and its tests; the diff summary module becomes unused and is removed.
- `docs/panel.md`, `docs/factory.md`, `factory-assessment.md` (note 6.3).
- The checker is not changed, so its manifest hash stays the same. No new dependencies.
