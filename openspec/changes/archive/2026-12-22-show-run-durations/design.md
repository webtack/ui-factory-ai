# Design

## Context

Attempts carry `startedAt` and `finishedAt`; the event log carries `run-started` and every status change.

## Decisions

- **Live attempt duration** is counted in the browser from `startedAt` of the latest attempt while the run is active and the attempt has no `finishedAt`.
- **Total run time** is derived from events: from `run-started` to the first later status that is not an executing one. A human decision made afterwards therefore does not count. Nothing is shown when either event is missing. A new stored field (alternative) would leave earlier runs without a total.

## Non-Goals

Total time on the `Demo record` or `Runs` pages; sub-second precision.
