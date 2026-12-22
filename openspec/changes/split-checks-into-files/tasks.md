# Tasks

## 1. Split the checker and follow it in the factory

The checker layout and the registry change together: either one alone leaves `button` unsupported.

- [x] 1.1 Move the generic helpers to `checker/lib/helpers.mjs`, the shared checks to `checker/lib/checks/build.mjs` (with `runBuild`) and `a11y-scan.mjs`, and the button checks to `checks/<id>.mjs` with `ids.mjs`, leaving `checks.mjs` as the imports and `CHECKS`, per design.md; JSDoc and comments kept or updated. Verify `npm run test:checker` passes (report tests show the same ids in the same order).
- [x] 1.2 Make `lib/components.mjs` reject a listed check whose file name disagrees with its id, with JSDoc; update `checker/test/components.test.mjs` with those cases and verify `npm run test:checker` passes.
- [x] 1.3 Make `factory/core/registry.ts` (both the directory and the `HEAD` listing) and `testButton.ts` follow the imports of `checks.mjs` in the order of `CHECKS`, with JSDoc; update `registry.test.ts` and the tests that name checker files (`controller.test.ts`, `isolation/tamper.test.ts`, `api.test.ts`). Verify `npm test -- factory` passes.
- [x] 1.4 Make `factory/core/sources.ts` return a check's own file, and remove `locateCheck` and `Source.range`, with JSDoc; verify `sources.test.ts` covers component, shared and `build` checks and an unavailable one, and that `npm test -- factory` passes.
- [x] 1.5 Update `docs/checker.md` (layout, how to add a check), `docs/factory.md` (API examples), and the layout line in `CLAUDE.md`; verify no page names a path that no longer exists (`grep -rn "checks.mjs" docs CLAUDE.md`).

## 2. Panel

- [x] 2.1 Update the checker paths in `panel/src/fake.ts` and `screens.test.tsx`, remove the range handling from `CodeDrawer.tsx`, `api.ts` and the `.marked` style, with JSDoc kept current; verify `npm test -w panel` passes.
- [x] 2.2 Update `docs/panel.md` (step table example and the Code drawer table, without marked lines); verify the paths in the examples exist.

## 3. Integration

- [x] 3.1 Run `npm run check:acceptance` and `npm run test:e2e -w panel`, then `npm run typecheck`; verify all pass, then open a check in the panel of a new run and confirm the drawer shows only that check (a run needs a committed tree; otherwise report it as not run).
