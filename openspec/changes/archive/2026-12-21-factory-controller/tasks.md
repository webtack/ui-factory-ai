# Tasks

## 1. Core state machine and persistence

- [x] 1.1 Scaffold `factory/` (TypeScript, Vitest config, config loader with `budgetUsd`, limits); verify `npm run typecheck` and a config-validation test (missing budget is refused).
- [x] 1.2 Implement the pure transition function and run record store in `factory/core/`; verify unit tests cover every legal transition and reject illegal ones (for example `approved` straight to `accepted`). Public code has English JSDoc.
- [x] 1.3 Implement the approval gate with card version hash; verify a test that editing the card after approval returns to `awaiting-approval`.

## 2. Executors, planner, checker integration

- [x] 2.1 Define the executor contract and implement the stub executor; verify a test that a full run passes through all states with the stub and no model call.
- [x] 2.2 Implement the Claude Code executor adapter using the `checker-isolation` workspace and policy; verify with a recorded dry run (no live model) that the generated command, environment and settings match the policy.
- [x] 2.3 Implement the planner step with `zod` card validation and manual bypass; verify tests for valid output, invalid output and bypass.
- [x] 2.4 Take the approved checker digest as a separate input, refuse to start on a mismatch, integrate the checker snapshot run and exit-code mapping (0, 1, 2); verify tests: a wrong digest does not start the run, exit 1 leads to `rejected`, exit 2 to `environment-error` without consuming an attempt.

## 3. Limits, stop, evidence

- [x] 3.1 Implement the attempt limit and stop with process-group termination; verify tests: the third failure hands off, and stop terminates a long-running fake process.
- [x] 3.2 Implement clean-tree check, attempt commits on `factory/<run-id>`, SHA binding and report-SHA verification; verify a mismatch test marks the attempt invalid.
- [x] 3.3 Implement the evidence layout and event log with replay; verify a finished stub run produces card, approval, per-attempt SHA, logs, diffs, reports, manifest hashes and ordered events.

## 4. API, CLI, docs

- [x] 4.1 Implement the loopback HTTP API and SSE stream; verify API tests for create, approve, stop, decide, results, event replay and that the bind address is 127.0.0.1.
- [x] 4.2 Add the `factory run` CLI and write `docs/factory.md` (setup, configuration including budget, running a stub run, running a real run, statuses, evidence layout); verify the documented stub-run commands work as written.
