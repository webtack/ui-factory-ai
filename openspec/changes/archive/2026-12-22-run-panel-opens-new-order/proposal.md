# Proposal

## Why

The `Run panel` link points back to the run that is already open, so after opening a stored run from `Runs` the link cannot be used to order a new one. The only way out is a small `New order` link below the run's content, which is easy to miss under long attempt tables.

## What Changes

- The `Run panel` link in the header always opens the new order form, whatever run was open, including one the server is still executing.
- A run that was left this way keeps going and is opened again from `Runs`.
- The `New order` link below the run screens is removed, because `Run panel` does the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: adds what the `Run panel` link opens.

## Impact

- `panel/src/App.tsx` and the panel tests (`panel/src/screens.test.tsx`, `panel/e2e/flow.spec.ts` if it relies on the old link).
- `docs/panel.md`.
- No change to the controller, its API or the stored runs.
