## 1. Checker: component folders

- [x] 1.1 Create `checker/components/button/` with `component.json` (`id: button`, `label: Save button`) and move the Save-button checks from `checker/lib/checks.mjs` into it; keep shared helpers, the axe scan, `build` and `visual-reference` in `checker/lib/`. Check ids and test ids stay the same. Add English JSDoc and state it in the verification.
- [x] 1.2 Add `--component <id>` (default `button`) to `checker/lib/args.mjs` and `checker/lib/main.mjs`: load only that component's checks plus the shared ones; an unknown component or a folder without checks ends with exit code 2 and no check reported as passed or failed. Put the component in `report.json` and `report.md`. JSDoc and usage text updated.
- [x] 1.3 Move the Save-button fixtures and self-tests with the checks; add self-tests for the default component, an unknown component, a folder without checks and "other components' checks do not run" (`npm run test:checker`).
- [x] 1.4 Docs: update `docs/checker.md` (options table, layout, how to add a component, what "supported" means) and `docs/button.md` (where the button's checks live).

## 2. Controller and API

- [x] 2.1 Add a registry reader (list from `HEAD` via git without a snapshot, and from a snapshot directory) with the support rule: valid `component.json`, id equals folder name, at least one check. JSDoc with `@example`.
- [x] 2.2 `factory/core/card.ts`: default `component` to `button` and map the legacy value `Save button` to `button` when parsing; `createRun` and `edit` reject an unsupported component with a message naming it and the supported ids; `start` re-checks against the pinned snapshot and refuses with a recorded reason. JSDoc updated.
- [x] 2.3 `factory/core/checker.ts`: pass `--component` from the approved card to the snapshot checker; `factory/planner.ts`: build the prompt from the component label.
- [x] 2.4 `GET /components` in `factory/api.ts` (ids and labels, no clean tree needed); `POST /runs` accepts an optional `component` that must match the card; CLI accepts `--component` (default `button`). Usage text and JSDoc updated.
- [x] 2.5 Tests (`npm test -- factory`): `modal` rejected by API, CLI, edit and planner path; `button` accepted; legacy value read as `button`; start refuses an unsupported component; the checker receives `--component`; listing works on a dirty tree.
- [x] 2.6 Update `factory/examples/card.json`, `scripts/demo/` and their tests to `component: "button"`; leave `evidence/` samples as recorded.
- [x] 2.7 Docs: update `docs/factory.md` (card fields, API table with `GET /components`, CLI example), `docs/demo.md` if it shows the card, and `docs/README.md`.

## 3. Panel

- [x] 3.1 Add `getComponents` to `panel/src/api.ts`; in `panel/src/OrderScreen.tsx` replace the fixed component field with a dropdown fed by it (preselected when there is one), show an error and block creating a run when the list cannot be loaded; send the chosen component. JSDoc updated.
- [x] 3.2 Update panel tests (`npm test -w panel`) and the end-to-end flow (`npm run test:e2e -w panel`), including the failed-load case.
- [x] 3.3 Docs: update `docs/panel.md` (Order screen, worked example) for the component dropdown.

## 4. Verification

- [x] 4.1 Run `npm run typecheck`, `npm run test:checker`, `npm run check:acceptance`, `npm test -- factory`, `npm test -- scripts`, `npm test -w panel`, `npm run test:e2e -w panel`, `npm run isolation:verify` as relevant, and `openspec validate component-registry`. Report which tests ran and why the rest were skipped.
