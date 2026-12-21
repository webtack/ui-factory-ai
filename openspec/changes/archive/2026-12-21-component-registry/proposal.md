# Proposal

## Why

A requirement card carries a free-text `component` field, and nothing checks it. A card for a "modal" is valid and can be approved, while the checker only knows the Save button's test ids. A green run on such a card would prove only that the Save button still works, not that the requested component was built. The factory should accept a card only for a component it has independent checks for.

## What Changes

- A component is **supported** when the checker has a folder for it: `checker/components/<id>/` with a `component.json` (`id`, `label`) and its own set of checks. The first and only supported component is `button` (label "Save button").
- The card's `component` becomes a registry key (`button`) instead of free text. The controller rejects a card, in the API, the CLI and the planner path, when its `component` is not supported, and checks it again at start against the pinned checker snapshot.
- New `GET /components` lists the supported components (read from the checker of `HEAD`, no snapshot or clean tree needed). The panel's Order screen shows them as a dropdown; with one entry it is preselected.
- The checker takes `--component <id>` (default `button`, so `npm run check:acceptance` is unchanged). It runs only that component's checks plus the shared ones (`build`, `a11y-scan`, `visual-reference`). An unknown component or a folder without checks is an environment error (exit 2), never a pass.
- The controller passes the component from the approved card to the checker; the checker never reads the card text. The report names the component.
- The existing Save-button checks move from `checker/lib/checks.mjs` into `checker/components/button/`; shared helpers stay in `checker/lib/`. The demo page contract (`data-testid` values) is unchanged.
- The planner prompt is built from the chosen component's label instead of a hard-coded "Save button".
- Documentation states how to add a component (a folder with checks) and that adding one is a checker change, not a card change.

**BREAKING**: `component` values change from `Save button` to `button` in cards, examples and the demo. Stored runs are not rewritten; reading a card still accepts the legacy value `Save button` and maps it to `button`.

Out of scope: any component other than `button` (no `modal` folder), per-component visual references, per-component demo pages and previews, and any change to the manifest, the policy or the digest logic.

## Capabilities

### New Capabilities

- `component-registry`: which components the factory supports, how a card's component is validated and how supported components are listed.

### Modified Capabilities

- `acceptance-checker`: the check set is selected by component and the report names it.
- `factory-panel`: the Order screen offers the supported components as a dropdown.

## Impact

- `checker/` (`run.mjs`, `lib/args.mjs`, `lib/main.mjs`, `lib/checks.mjs` split into shared helpers and `components/button/`, self-tests, fixtures), so the checker digest changes.
- `factory/core/card.ts`, `factory/controller.ts`, `factory/api.ts`, `factory/cli.ts`, `factory/planner.ts`, `factory/core/checker.ts`, new registry reader.
- `panel/src/OrderScreen.tsx`, `panel/src/api.ts`, panel tests and the end-to-end flow.
- `factory/examples/card.json`, `scripts/demo/`, `evidence/` samples, `docs/checker.md`, `docs/factory.md`, `docs/panel.md`, `docs/button.md`, `docs/README.md`.
