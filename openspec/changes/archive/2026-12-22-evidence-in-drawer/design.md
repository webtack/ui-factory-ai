# Design

## Context

`CodeDrawer` shows code, `EvidenceViewer` shows the diff and evidence under an attempt table. Each has its own open state in `ProgressTable`.

## Goals / Non-Goals

**Goals:** one drawer for every file the person opens from an attempt table, opened without moving the page.

**Non-Goals:** rendering Markdown, a resizable drawer, a modal drawer or backdrop, closing on a click outside, new API routes.

## Decisions

- A new `evidence` kind of `CodeTarget` replaces the separate open state, so one value decides what is shown.
- `EvidenceViewer.tsx` is removed; its diff marking moves into `CodeDrawer.tsx`.
- Evidence reuses the numbered `Code` view. The diff keeps its own view: its lines are diff lines, not file lines, so it is not numbered.
- The wide-screen rules in `styles.css` (the `body` padding and the `45vw` width) are removed. The drawer is already `position: fixed`, so it lies over the page at `min(44rem, 100%)`. It stays non-modal.

## Risks / Trade-offs

- The drawer is narrower than the old block, so long lines of `checker.log` and `report.json` scroll sideways more often.
- The drawer covers the right part of the tables. What is under it cannot be clicked until the drawer is closed.
