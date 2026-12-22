# Tasks

## 1. Controller

- [x] 1.1 In `loadConfig` set `budgetUsd` to `0` for `stub` and keep it required and positive for `claude`; update its English comments and JSDoc; verify with `npm test -- factory/config` (stub without a budget, with a valid and an invalid one; `claude` without one refused)
- [x] 1.2 In the controller refuse a non-positive budget at start only for `claude`; update comments; adjust tests that rely on a budget share; verify with `npm test -- factory`
- [x] 1.3 Show `[--budget <usd>]` in the CLI usage, state that it is required with `--executor claude` only, and update the comment; verify with `npm test -- factory/cli`, including a `serve` or `run` case without a budget
- [x] 1.4 Update the budget comments in `scripts/demo/run-demo.ts`; verify with `npm test -- scripts` and `npm run typecheck`
- [x] 1.5 Update `docs/factory.md` (configuration table, limits, CLI and API examples), `docs/demo.md` (`--budget` is ignored) and row 3.3 and the controller row of `factory-assessment.md`; verify that each documented stub command runs as written

## 2. Panel

- [x] 2.1 In `CostSummary.tsx` name the budget only when it is greater than 0; update its JSDoc; verify with `npm test -w panel`, including a zero-budget case
- [x] 2.2 Update `docs/panel.md` (start command, cost section) and the `serve` command in `docs/video-script.md`; verify the text matches the panel
