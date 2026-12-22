# Proposal

## Why

The run screen reports progress as one long list of lines, and the result screen shows only the latest attempt. A person cannot see what failed, what the fix attempt repaired, or whether it broke something that worked before.

## What Changes

- The run and result screens show a progress table: a row for the executor, a row for every check and a column for every attempt.
- A `Change` column compares the two latest attempts that have results: `fixed`, `broken`, `still failing` or `=`.
- The table states each attempt's verdict and duration, and lists the reasons of checks that failed or did not run below it, for every attempt.
- On the result screen the table replaces the single-attempt checks table.
- Each attempt's evidence (task, feedback, report, checker log, commit SHA) opens inside the panel.
- A read-only `Demo record` page shows the run recorded in `evidence/`, marked as a seeded defect, so the rejection and the fix are visible without starting a run.
- The panel gets the dark "control room" look of the reference dashboard: header with navigation, framed tables, status pills. Wording and flow do not change.
- On the run screen the event list stays, collapsed, under the table as the event log.
- A `Code diff` row lets the person open the diff of each attempt, compared with the version before it. The diff belongs to an attempt, not to a single check. This reverses the earlier removal of the diff from the result screen.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-run-control`: the local API serves the record in `evidence/` read-only.
- `factory-panel`: progress is a table by check and attempt with a change column with the code diff and the evidence of each attempt, and a demo record page; reasons move from a table column to a list below the table.

## Impact

- `panel/` (screens, styles, component and end-to-end tests).
- `factory/api.ts`: read-only routes for the record in `evidence/`. No change to the controller logic, the checker or stored runs.
- `docs/panel.md`.
