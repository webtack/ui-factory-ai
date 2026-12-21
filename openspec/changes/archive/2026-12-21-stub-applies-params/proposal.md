# Proposal

## Why

A run with the default `stub` executor always fails the parameter checks when the card orders anything other than the defaults. The stub leaves the workspace unchanged, so the demo page keeps the default text, colours and size, and `param-text`, `param-background`, `param-color` and `param-size` fail on every attempt (seen in run `run-20261221-210742-fc7ef1`: text "Зберегти1", red, yellow, small). To a person using the panel this looks like "parameters are not processed", although the checker is right: no executor applied them. Without a model there is no way to see a passing parametrised run.

## What Changes

- `ExecutorInput` gains `params`: the card's effective params resolved to the concrete values the demo page takes (text, CSS colours, size id). The controller builds them from the approved card and the component declaration; the executor never reads the card.
- The default stub (no script) applies these params to the workspace by rewriting the `DEFAULT_PARAMS` literal in `demo/params.ts`, the same file a real executor is expected to edit. A stub with a script runs its script after that, so existing tests and the seeded defect demo keep their behaviour.
- A card without `params` leaves the workspace unchanged, as today (the defaults already equal the checker defaults).
- The checker, its snapshot, the check ids and the independence rule are untouched: the checker still builds the workspace as the executor left it and compares computed styles with the ordered values.
- `docs/factory.md` and `docs/button.md` state what the stub does and who is responsible for putting ordered params into the page (the executor, not the build).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-run-control`: the "Pluggable executor" requirement now says the executor receives the resolved card params, and the stub applies them to the demo page; a new requirement fixes that the checker still verifies the result independently.

## Impact

- Code: `factory/executors/types.ts`, `factory/executors/stub.ts`, `factory/controller.ts` (builds `params` for the input), a small helper to resolve params and rewrite `demo/params.ts`.
- Tests: `factory/executors/*.test.ts`, `factory/controller.test.ts` (a stub run with params passes the `param-*` checks; one without params is unchanged).
- Docs: `docs/factory.md`, `docs/button.md`.
- Out of scope: the `claude` executor prompt (it already receives the parameters in the task text), marking stub runs in the panel, passing `VITE_BUTTON_PARAMS` from the controller to the checker build (rejected, see design).
