# Proposal

## Why

The order is limited to four fixed parameters (text, two colours, size), so a person cannot ask for anything else. One free-text instruction lets them describe what they want; because code cannot verify free text, the person who accepts the run verifies it.

## What Changes

- **BREAKING** The component parameters are removed: panel fields, `params` in the card, the API and the CLI (`--params`), parameter declarations in the checker, the checker's `--params` option and the demo page's params input.
- The card gets one optional free-text `instruction` (at most 2000 characters), part of the approved card version, given to the executor in the task text. The checker never reads it.
- **BREAKING** The checks `param-text`, `param-background`, `param-color`, `param-size` and `param-contrast` are removed.
- The result screen (and the CLI) state that the instruction was not checked by any automated check and that the person verifies it before accepting.
- The list "Checks that will verify the result" is removed from the order screen and shown only on the second step, the requirement card, before "Approve and run". The screens are numbered 1 Order, 2 Requirement card, 3 Run, 4 Result.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: the order is a component and an instruction; the checks are shown only on the card; the result names the instruction as verified by a human; parameter controls and the contrast warning are removed.
- `factory-run-control`: the card carries an instruction instead of params; the executor receives it in the task text; the stub no longer applies anything by itself.
- `component-registry`: components declare no parameters.
- `acceptance-checker`: no params input, no parameter checks and no contrast check.
- `accessible-button`: the demo page no longer takes params.

## Impact

- `checker/` (checks, `lib/params.mjs`, args, report, fixtures, tests). Its digest changes, so new runs pin a new checker snapshot.
- `factory/` (card, registry, controller, API, CLI, executors), `demo/`, `panel/` (and its end-to-end flow).
- `docs/`, `factory-assessment.md` and the recorded runs in `evidence/`, which list the old check ids.
- The default `stub` executor calls no model and cannot follow an instruction; only `--executor claude` acts on it.
