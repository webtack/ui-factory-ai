# Proposal

## Why

The demo video has to show the factory giving up: every attempt fails and the run goes to a human. Today `factory serve` cannot produce that on demand: the stub changes nothing and the correct button passes, so a failing run needs a hand-made copy of the project with the defect committed.

## What Changes

- New flag `--seed-defect` for `factory serve` and `factory run`: the stub executor injects the defective button of the branch `demo/defect` in every attempt and never fixes it, so the independent checker rejects all of them and the run ends as `handed-to-human`.
- The flag works with the `stub` executor only; with `claude`, or without the defect branch, the factory refuses to start and says why.
- A seeded run is recorded as seeded, and the panel labels it `Seeded defect`, so it cannot be taken for a real failure.
- The checker, attempt limit, time limit and statuses are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-run-control`: a seeded defect mode, its refusals and the record of a seeded run.
- `factory-panel`: the `Seeded defect` label.

## Impact

- `factory/` (CLI, configuration, controller, run record, executor endpoint), `scripts/demo/` (the defect injection moves to shared code; demo behaviour is unchanged), `panel/`.
- `docs/factory.md`, `docs/panel.md`, `docs/video-script.md`, `CLAUDE.md` status.
- No new dependencies.
