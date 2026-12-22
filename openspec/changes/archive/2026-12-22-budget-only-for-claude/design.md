# Design

## Context

`loadConfig` requires `budgetUsd` for every executor. `createRun` copies it into `limits.budgetUsd`, `start` checks it again, `attemptBudget` splits it, and only the `claude` executor reads the share. See `proposal.md` for the motivation.

## Goals / Non-Goals

**Goals:** one place decides the stub budget, so the CLI, the API, the panel and the demo behave the same.

**Non-Goals:** changing how the `claude` budget is validated, split or enforced; removing `--budget` from any command; rewriting recorded runs.

## Decisions

- **`loadConfig` sets `budgetUsd` to `0` when the executor is `stub`**, before the value is validated; for `claude` the value stays required and positive. The type stays `number`. Alternative: an optional field, rejected because it changes the run record and the panel types for the same meaning. Alternative: a placeholder in the CLI, rejected because the demo and other callers would still record a budget nobody uses.
- **The condition is the configured executor, not the presence of `--executor`**, so `--executor stub` behaves like the default.
- **`start` refuses a non-positive budget only when `config.executor` is `claude`.** It reads the configuration, not `executorSetup`, which tests replace.
- **The panel decides by the amount:** `budgetUsd > 0` shows the budget, otherwise the text is `No model was called.`, `No attempt yet.` or `Total: …` without it. A stub run recorded earlier with a positive budget still shows it, as recorded.
- **`decide` and `status` keep their placeholder budget**, still needed with `--executor claude`.

## Risks / Trade-offs

- A mistyped `--budget` with the stub is silently ignored -> intended: the value has no effect.
- Tests that expect a share of the budget with the default executor would get `0` -> they configure `executor: 'claude'` with their scripted executor.
