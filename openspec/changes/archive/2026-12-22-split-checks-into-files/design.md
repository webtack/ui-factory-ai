# Design

## Context

- `checker/components/button/checks.mjs` exports `CHECKS` (six checks) with shared constants and helpers; `checker/lib/checks.mjs` holds helpers, `BUILD_CHECK` and `a11y-scan`; `build` is performed by `runBuild` in `checker/lib/server.mjs`.
- The controller cannot import checker modules: `factory/core/registry.ts` reads ids and titles from the source text, and `factory/core/sources.ts` finds the file of a check at the run's base commit and computes the block range.

## Goals / Non-Goals

**Goals:** one check, one file, readable on its own; unchanged check behaviour and report.

**Non-Goals:** splitting the executor adapter; changing the drawer's look; re-recording the demo record; reading check code of runs recorded before the change.

## Decisions

### Layout

```
checker/components/button/checks.mjs     imports the files below; CHECKS sets the order
checker/components/button/checks/focus-reachable.mjs ... no-form-submit.mjs
checker/components/button/ids.mjs        IDS, the demo page contract
checker/lib/helpers.mjs                  CheckFailure, sel, pass, isActive, tabTo, readCounter, MAX_TABS
checker/lib/checks/build.mjs             the build definition and runBuild
checker/lib/checks/a11y-scan.mjs
checker/lib/checks.mjs                   imports the shared checks; checkIds, checkList
```

A check file has one `export default { id: '...', title: '...', async run() {} }` (`build` has no `run`; it exports `runBuild`). The definition keeps the `id`, `title` shape the registry reads.

Helpers move to `lib/helpers.mjs` because a check file importing from `lib/checks.mjs`, which imports that check file, is a cycle that fails when the check file is loaded first.

### `checks.mjs` stays as the list

```js
import focusReachable from './checks/focus-reachable.mjs';
import focusVisible from './checks/focus-visible.mjs';

export const CHECKS = [focusReachable, focusVisible];
```

The array sets the report order, as today, and `lib/components.mjs` keeps loading `CHECKS` unchanged, except that it verifies each id against its file name. The registry reads the same file as text: the default imports from `./checks/` and the names in the array, then the definition in each imported file. A name in the array with no such import, or an import that cannot be read, makes the component unsupported, so the list is never silently shortened. Alternative: ordering by numeric file name prefixes, rejected by the owner in favour of the array.

### A check file is self-contained

Code used by one check moves into its file (`FOCUS_PROPS`, `styleSnapshot`). The body of `expectActivation` is written in both `activate-enter` and `activate-space`: a shared helper would leave the drawer showing one call instead of the assertion. About ten duplicated lines are the accepted cost. Only generic page helpers and `IDS` are imported.

### Finding the source of a check

`checkSource` looks at the base commit for `checker/components/<id>/checks/<check>.mjs`, then `checker/lib/checks/<check>.mjs`. There is no fallback to the old layout: for an earlier run nothing is found and the drawer reports that the code is not available. `locateCheck`, `Source.range` and the marking and scrolling in `CodeDrawer` are removed.

## Risks / Trade-offs

- [Check code of earlier runs and of the committed demo record cannot be opened] → accepted by the owner; `npm run demo -- --overwrite` after the change is committed makes a new record, and it stays the owner's step.
- [Duplicated activation code can drift] → the checker self-tests cover both keys on the fixtures.
- [The registry reads source text] → the guard test compares its list with a real checker report.
