# Design

## Context

`buildProgress` (`panel/src/progress.ts`) makes a row from every `executor-activity` event. `CodeDrawer` shows one record of `edits.jsonl`, a pair of fragments. The attempt's `diff.patch` has three lines of context, and the run's repository is deleted when the run ends, so the whole file cannot be rebuilt later.

## Goals / Non-Goals

**Goals:** one row per file; visible progress at the bottom of the table; the whole file with all kept changes, for live runs and for the demo record.

**Non-Goals:** showing uncommitted files while the executor works; opening files that were only read; merging attempts into one diff; changing the event log, `edits.jsonl` or the `Show diff` view; filling in earlier runs.

## Decisions

- **Source: the committed change.** The controller writes `full.patch` next to `diff.patch`: `git diff` between the same two commits with a context larger than any component file, without `--binary`. Alternatives: replay the requested edits over the previous file (wrong when an edit is refused or discarded, and `old` can match several places); store copies of both versions (more files and a second diff implementation in the panel).
- **Transport:** `full.patch` joins the allow-list of evidence files, so runs and the demo record serve it through the existing route and no request names a source path. The panel splits it at the `diff --git` headers and takes the section of the row's path. It is not offered among the evidence buttons.
- **Rendering:** marks come from the patch itself, so they agree with `Show diff`. Each side is rebuilt from the section and highlighted separately, as today. The `diff` package is then unused in the panel and is removed.
- **Merging rows:** done in `buildProgress` by path within one attempt. The row keeps the list of its edit record numbers, used only to load the remarks. The event log still lists every action.
- **Loader row:** `buildProgress` gives the latest table of an active run a pending label from the status (executor, checker, or preparing a fix attempt); `ProgressTable` renders it as the last row with the existing spinner. It is shown even while a check row reads `checking`, so it does not flicker between steps. Before the first table exists, the stage indicator above already covers the wait.
- **Availability:** an `edits` row is a button when the attempt has a commit (the attempt's `hasDiff`).
- **`cut` notices:** they described the fragments and are dropped. A cut remark is still marked.

## Risks / Trade-offs

- [The requested content is no longer visible in the panel] → it stays in `edits.jsonl`.
- [While the executor works, an edit cannot be opened] → accepted; the row still appears live.
- [`evidence/` has no `full.patch`] → the drawer says so. Recording a new demo run fixes it; that needs a real executor run and is the owner's decision.
- [A large generated file makes a large record] → the component is small; binary files are only named.
