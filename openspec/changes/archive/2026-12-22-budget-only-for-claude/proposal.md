# Proposal

## Why

The default `stub` executor calls no model and spends nothing, yet `factory run` and `factory serve` refuse to start without a budget. A budget given to it is also recorded on the run and shown in the panel, as if it limited something.

## What Changes

- A budget is required only for the `claude` executor, whether `--executor` is given or not.
- With the `stub` executor (the default) any supplied budget (`--budget` or `FACTORY_BUDGET_USD`) is ignored, including an invalid one, and the run records a budget of `0`.
- The panel does not mention a budget for a run whose recorded budget is `0`.
- With the `claude` executor nothing changes: the budget must be greater than 0 and is split over the attempts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-run-control`: the budget limit applies only to the executor that can spend money.
- `factory-panel`: the cost summary shows the run budget only when the run has one.

## Impact

- Code: `factory/config.ts`, `factory/controller.ts`, the usage text in `factory/cli.ts`, `panel/src/CostSummary.tsx`, comments in `scripts/demo/run-demo.ts`, and the tests of these areas.
- Existing commands keep working: `--budget` is still accepted everywhere.
- Records: `limits.budgetUsd` stays a number. Runs recorded earlier, including `evidence/`, are not rewritten.
- Docs: `docs/factory.md`, `docs/panel.md`, `docs/demo.md`, `docs/video-script.md`, `factory-assessment.md`.
