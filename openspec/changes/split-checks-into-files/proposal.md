# Proposal

## Why

All checks of a component live in one file, so the code drawer of one check opens a long file, scrolls to a block and marks it. A person who wants to read one check should see only that check.

## What Changes

- Every check, including the shared `a11y-scan` and `build`, gets its own file that holds what that check does; `checks.mjs` stays and only imports them into `CHECKS`, which sets their order.
- The code drawer shows the file of the selected check as a whole. Line ranges, marking and scrolling to a block are removed.
- **BREAKING**: check code of runs recorded before the change, including the committed demo record, can no longer be opened.
- Check ids, titles, behaviour, report order and the report format do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-registry`: a component is supported by one file per check; adding a check means adding its file and listing it in `CHECKS`.
- `run-evidence`: the code of a check is its own file; no line range is given.
- `factory-panel`: the code drawer shows a single check, without marking or scrolling.

## Impact

- `checker/`: new `components/button/checks/`, `lib/checks/`, helpers moved out of `lib/checks.mjs`, `checks.mjs` becomes the list of imports.
- `factory/core/`: `registry.ts`, `sources.ts`, `testButton.ts` and their tests; `factory/controller.test.ts` and `factory/isolation/tamper.test.ts` where they name checker files.
- `panel/`: test data with checker paths; the range handling is removed from `CodeDrawer.tsx`, `api.ts` and the styles.
- `docs/checker.md`, `docs/factory.md`, `docs/panel.md`, `CLAUDE.md` layout notes.
- The checker digest changes, so a run needs a new approval. No new dependency.
