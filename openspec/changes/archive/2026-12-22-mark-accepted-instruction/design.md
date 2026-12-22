# Design

## Context

`ResultScreen` renders the instruction section whenever `run.card.instruction` is set, with a fixed heading and notice. The controller already records the decision as the run status `accepted` or `declined`. The checks table always renders a "Reason" column; the checker sets a reason only for checks that failed or did not run.

## Goals / Non-Goals

**Goals:** the section reads correctly in every status of the result screen, and the checks table has no empty column (see the delta spec).

**Non-Goals:** recording that the person compared the component with the instruction; showing who decided or when; changing the order or card screens.

## Decisions

- **Derive the wording from `run.status` alone.** It survives a reload and needs no new data. Alternative: a separate "instruction confirmed" checkbox before "Accept" — it adds a step and a stored field, and was not asked for.
- **Keep one function returning heading, text and tone for a status**, next to `handoffMessage` in `ResultScreen.tsx`, so the four variants are in one place and testable.
- **The mark is text first.** The heading names the decision; the existing green `.notice.good` style only reinforces it, so colour is not the only signal.

- **Decide the "Reason" column from the data, not from the check status:** it is shown when any row has a non-empty reason. Alternative: hide it on a green run by status — a reason on a passed check would then be lost.

## Risks / Trade-offs

- [A green mark could read as "checks verified the instruction"] → the sentence "No automated check verified it" stays next to it.
