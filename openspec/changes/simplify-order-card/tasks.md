# Tasks

## 1. Checker: titled checks, no `visual-reference`

- [x] 1.1 Give `build` a title and expose the shared checks (`build`, `a11y-scan`) with ids and titles in one place in `checker/lib/checks.mjs`, used by both `checkIds` and the report. JSDoc with `@example`. Verify: `npm run test:checker` passes and every check in a report has a non-empty `title`.
- [x] 1.2 Remove `visual-reference` from `checkIds` (`checker/lib/checks.mjs`), from `checker/lib/main.mjs` and from the report writers; keep `not-run` for checks that did not execute. Verify: checker self-tests assert that no report contains `visual-reference` and that a build failure still gives `not-run` browser checks.
- [x] 1.3 Check the existing check titles of `checker/components/button/checks.mjs` read as statements of what is verified (they are the executor's only guidance, see design Decision 3); reword any that do not. Verify: reviewed list recorded in the PR description; `npm run test:checker` passes.
- [x] 1.4 Update `docs/checker.md` (check list, report example, the `visual-reference` row replaced by a statement that screenshots are not compared). Verify: the report example matches a real `npm run check:acceptance` report and the code of 1.1-1.3 has English comments/JSDoc.

## 2. Registry: checks in the components listing

- [x] 2.1 Extend `ComponentInfo` and `parseComponent` in `factory/core/registry.ts` with `checks: { id, title }[]`, extracted from the component's `checks.mjs` and the shared definitions of `checker/lib/checks.mjs` (snapshot directory and `HEAD` variants), with `build` first. JSDoc with `@example`. Verify: `npm test -- factory/core/registry` passes for both read paths and for a folder with an unreadable check.
- [x] 2.2 Add the guard test of design Decision 2: the ids extracted for `button` equal the ids of a real checker report for `button`. Verify: the test fails when a check is added to `checks.mjs` in a form the extraction cannot read.
- [x] 2.3 Return the checks from the components endpoint (`factory/api.ts`). Verify: `npm test -- factory/api` covers the response shape and that every check has a non-empty title.
- [x] 2.4 Document the listing response in `docs/factory.md` (the API table and a `curl` example). Verify: the example output matches a real response.

## 3. Card, controller, API and CLI without free text

- [x] 3.1 Find where a card hash is computed and where it is only read (`factory/core/store.ts`, `approval.ts`). Verify with a test that a stored run whose `card.json` still has `title`, `requirements` and `notes` is read with its recorded `cardHash` and `approval` unchanged (spec: `Cards stored before this change stay readable`). Fix any read path that recomputes the hash.
- [x] 3.2 Change `CardSchema` in `factory/core/card.ts` to `component` and `params`; strip the removed fields when reading a stored card, and reject them on input with a message naming the field. Update `hashCard`, `parseCard`, JSDoc and `@example`. Verify: `npm test -- factory/core/card` covers a new card, a legacy card, and rejection of `requirements`.
- [x] 3.3 Rewrite `renderTask` to produce the component, the effective params and the "Checks that will verify the result" list from `ComponentInfo.checks`; no requirements or notes. Verify: `npm test -- factory/core factory/executors` covers a task with checks, with params and without params, and a test confirms the listed ids equal a checker run's ids.
- [x] 3.4 Remove `factory/planner.ts`, `PlannerError`, the `generate` dependency and the planner prompt tests; change `createRun` in `factory/controller.ts` to take `component`, `params` and `checkerDigest` only, drop `order` from new run records (keep it readable on old ones). Verify: `npm test -- factory/controller` creates a run with no model configured, and `npx tsc --noEmit` passes.
- [x] 3.5 Change `POST /runs` in `factory/api.ts` and the CLI in `factory/cli.ts` (`--component`, `--params` as JSON, no `--order`, no `--card`, no claude "generator"); remove the 422 planner branch. Verify: `npm test -- factory/api factory` covers creation with and without params, an unsupported component and a card with free text.
- [x] 3.6 Update `docs/factory.md` (run creation, the API table, the CLI usage and examples, removal of the planner) and `docs/button.md` where it mentions the order. Verify: every command in the pages runs as written on a clean tree with the stub executor, and the code of 3.2-3.5 has English comments/JSDoc.

## 4. Panel

- [x] 4.1 Update the panel types, `panel/src/api.ts` and `panel/src/fake.ts` for the new card, the component checks and `createRun` without `order`. Verify: `npm test -w panel` compiles and the fake server tests pass.
- [x] 4.2 Rewrite `panel/src/OrderScreen.tsx`: remove the free-text order, stack selector, "write the card myself" mode, `CardFields` and the planner error path; create the run from component and params; show the read-only checks on the new-order and card-review screens (error and disabled approval when they cannot be loaded); show the card by the component label. JSDoc. Verify: `npm test -w panel` covers the spec scenarios `No free text`, `Checks shown`, `Checks cannot be read`, `Edit invalidates approval` and `Approve a card`.
- [x] 4.3 Add a diff summary in `panel/src/ResultScreen.tsx`: a pure function that parses a unified diff into files with added/removed counts (binary and renamed entries without counts), a file list, and the full diff in `<details>`; empty diff message kept. JSDoc with `@example`. Verify: unit tests for plain, binary, renamed and empty diffs, and the screen tests for `Changed files listed` and `No changes`.
- [x] 4.4 Change the `not-run` screen test to use a check skipped after a build failure instead of `visual-reference`. Verify: `npm test -w panel` passes with no mention of `visual-reference` left in `panel/`.
- [x] 4.5 Update `panel/e2e/flow.spec.ts` and `panel/e2e/server.ts` for the new order flow. Verify: `npm run test:e2e -w panel` runs an order to a green run and the result screen shows the changed-file list.
- [x] 4.6 Update `docs/panel.md` (order screen, card with checks, result screen, step 5 of the walkthrough without `visual-reference`). Verify: the walkthrough steps match what the e2e flow does, and the code of 4.1-4.3 has English comments/JSDoc.

## 5. Demo, evidence and project docs

- [x] 5.1 Remove `visual-reference` from `scripts/demo/checks.ts`, `evidence.ts` and their tests. Verify: `npm test -- scripts` passes.
- [ ] 5.2 Update `docs/demo.md` and regenerate `evidence/` with `npm run demo` once the checker changes are committed (the checker digest changes; the old digest stays in earlier records). Verify: `evidence/INDEX.md` and both `report.json` files contain no `visual-reference` and the defective run still fails exactly the seeded check.
- [x] 5.3 Update `CLAUDE.md` (the "visual comparison (only with a reference)" step in the check order, the panel line, the status line), `docs/README.md`, `docs/pull-request.md`, `docs/submission-checklist.md`, `docs/video-script.md` and `factory-assessment.md` where they mention the order text, requirement criteria or `visual-reference`. Verify: `grep -rn "visual-reference\|requirements\|What should be built" docs CLAUDE.md factory-assessment.md` shows only intended historical mentions.

## 6. Integration

- [x] 6.1 This change touches the card schema, the checker and shared fixtures, so run the whole suite: `npm run typecheck`, `npm test`, `npm run test:checker`, `npm run test:e2e -w panel`, `npm run isolation:verify`. Verify: all pass; report any that were not run and why.
- [x] 6.2 Run `openspec validate simplify-order-card --strict` and confirm each spec scenario of the five delta specs has a covering test or a documented manual check. Verify: the validation passes and the coverage list is recorded in the PR description.

## Workflow follow-up

- Archive the change after the owner accepts the result; sync the delta specs to the main specs.
