# Proposal

## Why

The result screen asks a human to accept or decline a component, but it does not show the component. It shows a list of changed files that is mostly noise (the executor's workspace has no `checker/`, so the diff against the base commit lists dozens of checker files as removed next to the one real change) and three raw evidence links. The reviewer cannot see what is being accepted or where it lives.

## What Changes

- The result screen shows the built component (the same sandboxed preview as the run screen) and names the component's source file and the files the executor changed.
- The list of changed files, its full diff and the evidence links move into a collapsed "Technical details" block; they stay available but no longer lead the screen.
- Paths under `checker/` are left out of the changed-files list, because the executor does not own them; the full diff and `diff.patch` stay unfiltered.
- Each component declares its source file in the checker's component declaration, and the components listing returns it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: the Result screen requirement changes (component preview and file paths first, diff and evidence collapsed, checker paths not listed as changes).
- `component-registry`: a component declares its source file, and the components listing returns it.

## Impact

- `checker/components/button/component.json` (new `source` field) and `checker/lib/components.mjs`; the checker snapshot digest changes, so the isolation snapshot is regenerated.
- `factory/core/registry.ts` and `factory/api.ts` (`GET /components` and the results response carry the source path).
- `panel/src/ResultScreen.tsx`, `panel/src/diff.ts`, `panel/src/api.ts` and their tests; `docs/panel.md`, `docs/checker.md` / `docs/factory.md` where the declaration or listing is described.
- Out of scope: the run screen, the order screen, the evidence files themselves, and how the workspace is prepared.
