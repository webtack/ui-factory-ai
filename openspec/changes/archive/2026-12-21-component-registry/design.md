## Context

The card schema accepts any non-empty `component` string (`factory/core/card.ts`). The checker is a single list of Save-button checks in `checker/lib/checks.mjs` driven by `checker/lib/main.mjs`, and it does not know about the card. The controller pins the checker by exporting `checker/` of `HEAD` into a read-only snapshot protected by a manifest, and runs it with `--target` and `--out` only (`factory/core/checker.ts`). See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**
- One source of truth for supported components, protected like the rest of the checker.
- A card for an unsupported component cannot be created, approved or started, whatever client sent it.
- Adding a component later means adding a checker folder, with no card, schema or panel change.

**Non-Goals:**
- Any second component, per-component demo pages, previews or visual references.
- Changing the manifest, the policy or the digest logic.

## Decisions

1. **The registry is the folder layout.** `checker/components/<id>/component.json` (`{ "id", "label" }`) plus `checks.mjs`. Supported means the folder exists, the JSON is valid, its `id` equals the folder name and the checks module exports at least one check. There is no second list to drift out of sync, and a component cannot be listed before it has tests. Alternative rejected: an enum in `CardSchema`, which would allow a component without tests.
2. **Registry is protected by the existing snapshot.** At start the controller reads the registry from the pinned snapshot, so the manifest already covers it and the executor cannot add a component.
3. **Reading before a snapshot exists.** Card creation and `GET /components` read the registry of `HEAD` with `git ls-tree` / `git show`, so they need neither a clean tree nor a snapshot. The start-time check against the snapshot is the authoritative one.
4. **Validation lives in the controller, not in zod.** `CardSchema` keeps `component` as a non-empty string defaulting to `button`; `createRun` and `edit` validate it against the registry. This keeps the schema free of I/O and gives one place for the error message.
5. **The controller passes the component.** `runSnapshotChecker` adds `--component <id>` from the approved card. The checker never reads the card, so card text still cannot influence what is checked. The report records the component.
6. **Checker layout.** Shared helpers (`tabTo`, `readCounter`, `CheckFailure`, the axe scan, build, server, report) stay in `checker/lib/`. The existing Save-button checks and their fixtures move to `checker/components/button/`; check ids and test ids do not change, so reports stay comparable.
7. **Default `button` in the checker CLI** so `npm run check:acceptance` and the demo keep working unchanged.
8. **Legacy value.** Stored cards and `evidence/` samples with `component: "Save button"` stay as they are; the parser maps that exact legacy value to `button`. New cards, examples and the demo use `button`.
9. **Planner prompt from the label.** The prompt takes the component label from the registry instead of a hard-coded phrase; an unsupported component never reaches it.

## Risks / Trade-offs

- Moving checks is a refactor of the acceptance gate. Mitigation: the existing checker self-tests and fixtures move with it and must pass unchanged in behaviour; check ids stay the same.
- The checker digest changes once, because `checker/` changes; a previously supplied digest needs a new approval.
- A component folder with weak checks counts as supported. Mitigation: the minimum is one check and the docs state that "supported" means "has the checks in its folder", not that they are complete.
- Reading the registry from `HEAD` can differ from the snapshot used later if `checker/` is committed in between. Mitigation: the start-time check against the snapshot is authoritative and refuses with a clear reason.
