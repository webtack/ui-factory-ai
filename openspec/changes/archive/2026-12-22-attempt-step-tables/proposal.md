# Proposal

## Why

While a run is working, the panel shows almost no progress: one `Executor` cell is overwritten by each file action and all check results appear at once after the checker exits. A person also cannot see what code performs a check, or what the executor wrote at a given step.

## What Changes

- The progress view becomes one table per attempt that grows downward: a row for the executor start, a row for every file action and a row for every check, each naming the responsible file.
- The checker reports each check when it starts and when it finishes, so check rows appear while it runs. The written report stays the only source of the verdict.
- Clicking a file opens a side drawer with highlighted, line-numbered code: the check's definition, the executor adapter and task for the start row, and the requested change for an edit row.
- The controller records the change each edit or write step asked for. Executor activity events still carry no file content.
- When two or more valid attempts have results, a small comparison table of checks keeps the `Change` column.
- The Run, Result and Demo record pages use the same view.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `acceptance-checker`: check progress is reported while the checker runs.
- `factory-run-control`: the controller appends check progress events as they arrive.
- `run-evidence`: requested edits are recorded per attempt; the code behind each step can be read.
- `factory-panel`: per-attempt step tables, a code drawer, and file names shown outside the diff (today forbidden on the result screen).

## Impact

- `checker/lib/main.mjs` (changes the checker digest), `factory/core/checker.ts`, `factory/controller.ts`, `factory/executors/`, `factory/api.ts`.
- `panel/`: progress model, table component, new drawer, new syntax-highlighting dependency.
- `docs/checker.md`, `docs/factory.md`, `docs/panel.md`.
- With the `stub` executor there are no file-action rows, so the committed demo record shows the start row and the checks only. It does not need to be recorded again.
