# Design

## Context

`CodeDrawer` is a fixed panel over the page. Nothing marks the page behind it.

## Goals / Non-Goals

**Goals:** a dimmed overlay that closes the drawer on click.

**Non-Goals:** a focus trap or `aria-modal`.

## Decisions

- A sibling element rendered by `CodeDrawer` under the drawer, hidden from assistive technology: the keyboard already closes the drawer with `Escape` or **Close**.
- A native `<dialog>` with `showModal()` is not used: it would also trap focus, which was not asked for.

## Risks / Trade-offs

- The overlay blocks the mouse only. The keyboard can still move focus to the page behind it.
