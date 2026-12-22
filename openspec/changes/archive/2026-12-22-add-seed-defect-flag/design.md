# Design

## Context

See `proposal.md`. `scripts/demo/run-demo.ts` already injects the files of `demo/defect` through a `StubExecutor` script, and takes the corrected version back on attempt 2. The CLI builds a `FactoryController` from the configuration only.

## Goals / Non-Goals

**Goals:** one flag that reliably produces a run with all attempts rejected, using the real checker.

**Non-Goals:** other failure scenarios (the time limit already has `--time-limit`), choosing the defect ref or the defect, a switch in the panel, changes to the demo record.

## Decisions

- **Configuration, not a panel control.** `seedDefect: boolean` (CLI `--seed-defect`) applies to the whole server, so the mode is chosen by the person who starts it and is rejected by configuration validation together with `claude`. A panel switch would let a normal server produce fake failures.
- **Shared injection code.** The reading and applying of the defect files moves from the demo to `factory/`, keeping the guard against changes to `checker/` and dependency manifests. The demo and the flag then cannot drift apart. Alternative: copying the code into the CLI, rejected.
- **Loaded at start-up.** `run` and `serve` resolve `demo/defect` when the controller is created, so a missing branch fails at once, not in the middle of a recording. `decide` and `status` ignore the flag.
- **The same defect in every attempt.** The script writes the defective files on each attempt, so no attempt can pass. Attempts 2 and 3 have an empty diff, which shows truthfully that nothing was fixed.
- **Fixed ref `demo/defect`.** It is the one the demo and the docs use.
- **The record is written at start.** `run.json` gets an optional `seededDefect: { ref, sha }` when execution starts, because that is when the server's mode takes effect; a run created on one server may be started on another. Screens before the start use `GET /executor`, which reports the mode; run, result and history screens use the run record, so the label survives a restart.

## Risks / Trade-offs

- [A seeded failure is taken for a real one] → label on the screens, field in the record, a line in the CLI output.
- [`demo/defect` drifts from the component] → same condition as for the demo; it is documented in `docs/demo.md`.
- [A fresh clone has no local branch] → the refusal names the branch and the fetch command.
