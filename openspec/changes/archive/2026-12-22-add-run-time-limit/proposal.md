# Proposal

## Why

A run is bounded by attempts and, with `claude`, a budget, but not by time: a hanging executor or `npm run build` waits until a human presses stop. The course checklist (principle 3.3) asks to limit time, attempts and budget and to check escalation; only the time limit is missing.

## What Changes

- A wall-clock limit for one whole run, measured from the start of execution, 10 minutes by default and configurable (configuration and CLI option).
- When the limit expires, the running processes are ended, no later stage starts, and the run ends as `handed-to-human` with a reason that names the limit.
- The limit is recorded with the run's other limits.
- The panel names the time limit as the handoff reason instead of the attempt limit.
- While a run is active, the panel shows how long the run has lasted against its time limit.
- This reverses the earlier owner decision "no wall-clock time limit" (`factory-run-control`, requirement "Budget limit").

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-run-control`: the budget requirement no longer forbids a time limit; a run time limit is added.
- `factory-panel`: the handoff message names the time limit; an active run shows its time against the limit.

## Impact

- `factory/`: `config.ts`, `cli.ts`, `controller.ts`, `core/states.ts`, `core/store.ts`, tests.
- `panel/src/`: handoff message, run time line, event wording and known event types, one outdated comment.
- Docs: `docs/factory.md`, `docs/panel.md`, `docs/project-card.md`, `docs/pull-request.md`, `docs/video-script.md`, `factory-assessment.md`, `CLAUDE.md`.
- No new dependencies. Stored runs and `evidence/` stay readable and are not re-recorded. The checker is not changed.
