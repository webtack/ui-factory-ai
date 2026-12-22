# Proposal

## Why

The drawer lies over the page, but the page around it looks as usual, so it is not clear that the drawer is a layer above it.

## What Changes

- A dimmed overlay covers the page behind the drawer.
- Clicking the overlay closes the drawer, like **Close** and `Escape`.
- The page behind the overlay cannot be clicked, so another file is opened after closing the drawer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: the code drawer has an overlay.

## Impact

`panel/src` (drawer, styles, tests), `panel/e2e`, `docs/panel.md`. No API or evidence format changes.
