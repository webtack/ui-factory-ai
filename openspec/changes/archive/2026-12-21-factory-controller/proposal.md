# Proposal

## Why

Something has to run the pipeline of `docs/goal.md`: approved requirement, executor agent, independent checker, report, human decision. It must count attempts, enforce the attempt limit and the budget limit, pin every result to a commit SHA, stop on request and never treat the agent's "done" as acceptance. This change builds that controller as a Node service with a local API, so the web panel (`factory-panel`) and a CLI can both drive it.

## What Changes

- Add `factory/`, a TypeScript controller with a run state machine and persistent run records.
- Add a pluggable executor interface with two implementations: a Claude Code executor (`claude -p`, restricted by `checker-isolation` policy) and a deterministic stub for tests.
- Add a planner step that turns a free-text order into a requirement card draft; a human approves a specific card version.
- Enforce limits: at most two fix attempts after the first failed check (the only bound on a run; there is no wall-clock limit by owner decision), a budget that must be set before start, handoff to a human otherwise.
- Persist per-run evidence tied to commit SHAs.
- Expose a local HTTP API with an event stream, and a CLI `factory run`.

## Capabilities

### New Capabilities
- `factory-run-control`: run lifecycle, approval gate, limits, stop, executor interface, final statuses and the local API.
- `run-evidence`: what is recorded for each run and attempt and how it is tied to code versions.

### Modified Capabilities

## Impact

- New code in `factory/` (core, executors, planner, API, CLI) and runtime data in `runs/` (git-ignored).
- Uses `checker-isolation` for snapshots and policies and `acceptance-checker` for verdicts.
- New dependencies: a small HTTP server library, `zod` for validation.
- New docs: `docs/factory.md`.
- Out of scope: the independent reviewer agent role from `goal.md`, multiple components, release or PR merge automation.
