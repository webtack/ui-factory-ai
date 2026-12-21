# Tasks

## 1. Component declares its source file

- [x] 1.1 Add `"source": "src/button/Button.tsx"` to `checker/components/button/component.json`, read it in `checker/lib/components.mjs`, and reject a declaration without it; add English JSDoc and a checker self-test (`npm run test:checker`) for both cases.
- [x] 1.2 Return `source` from the controller registry (`factory/core/registry.ts`) and `GET /components` (`factory/api.ts`) and include it in the panel's `Component` type (`panel/src/api.ts`); verify with `npm test -- factory`, with JSDoc updated.
- [ ] 1.3 Regenerate the isolation snapshot and manifest for the changed checker and verify with `npm run isolation:verify` and `npm test -- factory/isolation`.
- [x] 1.4 Document the `source` field and the listing in `docs/checker.md` and `docs/factory.md` with a concrete example response; verify the example matches `GET /components` output.

## 2. Result screen shows the component

- [x] 2.1 Make `summarizeDiff` consumers drop paths under `checker/` for the executor-changes list only (full diff text untouched); add cases to `panel/src/diff.test.ts` (checker removals plus `demo/params.ts` lists one file), with JSDoc.
- [x] 2.2 Rework `panel/src/ResultScreen.tsx`: preview iframe (shared with the run screen), `Component source` line from the registry, `Changed by the executor` list, and a closed `<details>` "Technical details" holding the full diff and evidence links; "no files changed" and "no build" states per the spec. Verify with `npm test -w panel` (update `screens.test.tsx`) with JSDoc and `@example` updated.
- [x] 2.3 Update `panel/e2e/flow.spec.ts` for the new layout (preview visible, technical details collapsed, evidence links reachable after opening) and verify with `npm run test:e2e -w panel`.
- [x] 2.4 Update `docs/panel.md` (Result screen description and the walkthrough step that reads the changed files) and verify the text matches the screen.
