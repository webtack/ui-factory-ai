# Proposal

## Why

An attempt's duration appears only after the attempt ends, and a finished run shows no total time. The owner wants both.

## What Changes

- The duration of the running attempt grows while it runs.
- The result screen shows the total run time.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: live attempt duration and total run time.

## Impact

`panel/src/`, `docs/panel.md`. The controller, stored runs and `evidence/` are not changed.
