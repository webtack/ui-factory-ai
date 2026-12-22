# Proposal

## Why

Code behind a step opens in a drawer, but the diff and evidence links under the same table open a separate block below it. Two ways of viewing files on one screen are confusing, and the block pushes the next attempt down the page. On a wide screen the drawer also shifts the whole page to the left when it opens, so the content the person was reading moves.

## What Changes

- `Show diff`, `task.md`, `feedback.md`, `report.md`, `report.json`, `checker.log` and `sha.txt` open in the code drawer.
- The block under an attempt table is removed. One drawer shows one file at a time.
- Evidence files have line numbers; `.md` and `.json` are highlighted and stay plain text (Markdown is not rendered).
- The drawer opens over the page on any screen width; the page behind it keeps its place and width.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: where the diff and evidence are shown, what the code drawer holds and how it lies over the page.

## Impact

`panel/src` (drawer, progress table, styles, tests), `panel/e2e`, `docs/panel.md`. No API or evidence format changes. The `Demo record` page uses the same tables and changes with them.
