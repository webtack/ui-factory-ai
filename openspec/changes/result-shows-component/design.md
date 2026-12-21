# Design

## Context

The result screen (`panel/src/ResultScreen.tsx`) lists the files of `GET /runs/:id/attempts/:n/diff`. That diff is `git diff <base> <attempt>` of the executor's workspace, which has no `checker/` folder, so every checker file shows as removed (30 of 31 entries in a real run; the one real change was `demo/params.ts`). The preview already exists: `GET /runs/:id/results` returns `previewUrl`, and the run screen embeds it in a sandboxed iframe. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- The reviewer sees the component and where its source lives before deciding.
- The list of executor changes shows only what the executor owns.

**Non-Goals:**
- Changing how the workspace is prepared or why `checker/` is absent from it.
- Changing `diff.patch`, the evidence files or the run screen.

## Decisions

- **Source path lives in the checker's `component.json` (`source`), returned by `GET /components`.** The registry is already the single place where a component is described, and the listing already flows to the panel. Alternative: a constant in the panel; rejected because a second component would need a panel change. Trade-off: `component.json` is part of the checker snapshot, so the digest changes and the snapshot is regenerated once.
- **Filter `checker/` in the panel (`summarizeDiff` consumer), not in the API.** The API keeps returning the true diff, so the collapsed "Full diff" and `diff.patch` stay faithful. The filter is a plain path-prefix rule in one function.
- **Reuse the existing preview iframe component** from the run screen (extract it if it is inline) rather than a second implementation, so both screens sandbox it identically.
- **"Technical details" is a native `<details>`**, closed by default, holding the changed-files diff and the evidence links. Alternative: remove the evidence links; rejected because the evidence requirements still apply.
- **The source path is shown as `Component: <path>`; executor changes as a separate list `Changed by the executor`.** Both are shown because in a green run the executor often changes only `demo/params.ts`, not the component file.

## Risks / Trade-offs

- [Digest change invalidates existing approvals or stored snapshots] → regenerate the isolation snapshot and manifest in the same task and re-run `npm run isolation:verify`.
- [A reviewer reads "Component: src/button/Button.tsx" as "the executor edited it"] → the two lists are labelled separately and the path line says "Component source", not "changed".
- [Hiding `checker/` could hide a real executor edit of it] → the executor cannot own `checker/` (isolation policy); an edit there is an isolation violation reported by its own verdict, and the unfiltered diff stays one click away.
