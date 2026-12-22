# Proposal

## Why

An attempt table has one row per file action, so a file the executor read once and edited three times takes four rows. Each edit opens only its own fragment, and the person has to assemble the change of the file in their head.

## What Changes

- An attempt table has **one row per file**: all reads, searches and edits of the same path are one row, placed where the file first appeared, labelled with the strongest action (`edits` over `reads` over `searches`).
- While the run is active, the latest attempt table ends with a **loader row** that says what is working, so progress is visible between steps.
- The row of an edited file opens **the whole file as a diff**: every line of the file, with the lines the attempt removed and added marked, all changes together.
- The diff shows **what was kept** (the committed attempt against the previous version), not what the executor asked for.
- **BREAKING** (panel behaviour): the fragment diff of a single requested edit is no longer shown. The executor's remarks about the edits of the file stay, listed together.
- An edited file opens once the attempt is committed, not while the executor is still working.
- Each attempt records the whole content of the changed files as a diff with full context. Runs recorded earlier, including the current `evidence/`, have no such record and say so.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: rows of the progress table (including the loader row), what the code drawer shows for an edited file, and the remarks in it.
- `run-evidence`: a full-context diff is recorded per attempt.

## Impact

- `factory/core/git.ts`, `factory/controller.ts`, `factory/api.ts` (new evidence file `full.patch`).
- `panel/src/`: `progress.ts`, `ProgressTable.tsx`, `CodeDrawer.tsx`, `styles.css`, their tests and `panel/e2e/`.
- `docs/panel.md`, `docs/factory.md`, `docs/demo.md`.
- No change to the checker, the executor, the event log or the requested-edit records. No new dependency.
