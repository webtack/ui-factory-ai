# Proposal

## Why

The drawer of an edit row shows the replaced and the new text as two separate blocks, so the reader has to compare them by eye. It also does not say why the executor made the edit, although the executor often states it just before editing.

## What Changes

- The drawer of an edit row shows one diff instead of two blocks: removed lines marked `-`, added lines marked `+`, unchanged lines as context, with syntax highlighting.
- A whole-file write is shown with every line added.
- The factory records the executor's remark, meaning the last message it wrote before the edit, together with the requested edit.
- The drawer shows that remark under an "Executor said" label when there is one.
- The fixed notices stay as they are, so the drawer reads the same when there is no remark (stub executor, earlier runs, an executor that wrote nothing).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `run-evidence`: the record of a requested edit also keeps the executor's remark.
- `factory-panel`: the drawer of an edit row shows a diff and the remark.

## Impact

- `factory/executors/claude-stream.ts`, `factory/executors/types.ts`, `factory/core/edits.ts`, `factory/controller.ts`.
- `GET /runs/:id/attempts/:n/edits/:k` (and the same under `/demo`) may return two more fields, `remark` and `remarkCut`.
- `panel/src/CodeDrawer.tsx`, `panel/src/api.ts`, `panel/src/styles.css`; a diff library becomes a dependency of the `panel` workspace.
- `docs/panel.md`, `docs/factory.md`.
- The event log, the checker, verdicts and the committed demo record do not change.
