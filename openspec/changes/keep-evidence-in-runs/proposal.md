# Proposal

## Why

A run directory (`runs/<run-id>/`) already holds everything about a run, but the demo copies it into `evidence/`, and a second hand-made copy lives in `evidence-claude/`. Two extra directories and a second layout duplicate the same records.

## What Changes

- **BREAKING**: `npm run demo` no longer writes `evidence/`, and its `--evidence` option is removed.
- The demo writes its summary (seeded-defect statement, SHA to verdict, checker manifest hash) into the run directory and prints the path of that directory.
- `evidence/` and `evidence-claude/` are deleted.
- One recorded demo run is committed under `runs/<run-id>/`; every other run stays git-ignored. The homework asks for the SHAs, commands and results of both outcomes and for a path to that proof.
- The record of the `claude` executor run is not committed; it is shown in the video demo.
- The documentation and submission files point to the committed run.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `controlled-defect-demo`: the exported evidence bundle in `evidence/` is replaced by a demo summary inside the run directory.

## Impact

- `scripts/demo/` (runner, evidence export, tests), `.gitignore`.
- `evidence/`, `evidence-claude/` (removed), `runs/<run-id>/` (one run added).
- `docs/`, `CLAUDE.md`, `factory-assessment.md`.
- The controller, checker, isolation and panel are not changed.
