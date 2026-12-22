# Tasks

Every task that adds or changes public code includes English comments and JSDoc, checked as part of its verification.

## 1. Checker and demo page

- [x] 1.1 Remove `param-text`, `param-background`, `param-color`, `param-size`, `param-contrast`, `checker/lib/contrast.mjs` and its test data, the `--params` option, `checker/lib/params.mjs`, the params in the report and the params, palettes and sizes in `component.json`; prune the parameter and contrast fixtures and tests (keep `good-button`); add a case for a relabelled readable button. Verify `npm run test:checker` passes and JSDoc is updated.
- [x] 1.2 Remove `demo/params.ts`, its test and `VITE_BUTTON_PARAMS`; put the default label in `demo/main.tsx`; drop the unused size modifiers and colour custom properties from `button.css` only if nothing else uses them. Verify `npm run typecheck`, `npm run build` and `npm run check:acceptance` pass, and comments are updated.
- [x] 1.3 Update `docs/checker.md` and `docs/button.md` (checks, options, demo page) and verify their commands run as written.

## 2. Controller

- [x] 2.1 Replace `params` with `instruction` in the card (trim, 2000 limit, strict input, old fields dropped on read) and remove parameter declarations and validation from the registry. Verify `npm test -- factory/core` passes and JSDoc is updated.
- [x] 2.2 Put the instruction into the task text, drop params from the executor contract and the stub, stop passing params to the checker, and refuse a start when the card does not match the approved hash. Stop copying `demo/params.ts` in `factory/isolation/fixture.ts`. Verify `npm test -- factory` passes and JSDoc is updated.
- [x] 2.3 Accept `instruction` in `POST /runs` and as CLI `--instruction`, reject `params`, remove `--params`, and print after a passed CLI run that the instruction was not checked. Verify `npm test -- factory` passes and JSDoc and usage text are updated.
- [x] 2.4 Update `docs/factory.md` and `docs/isolation.md` (card, API, CLI, task text, stub versus `--executor claude`) and verify the documented commands run as written.

## 3. Panel

- [x] 3.1 Replace the parameter controls and contrast warning with one instruction textarea on the order and card screens, remove the check list from the order screen, renumber the headings, and delete `panel/src/contrast.ts` and its test. Verify `npm test -w panel` passes and JSDoc is updated.
- [x] 3.2 Show on the card and the result screen that the instruction is verified by a human, with its text next to Accept and Decline and no check row. Verify with panel tests for a run with and without an instruction; JSDoc is updated.
- [x] 3.3 Update the end-to-end flow and `docs/panel.md`. Verify `npm run build -w panel` and `npm run test:e2e -w panel` pass.

## 4. Integration

- [x] 4.1 Update `docs/README.md`, `docs/demo.md`, `factory-assessment.md`, `docs/submission-checklist.md`, `docs/video-script.md`, `docs/pull-request.md` and `CLAUDE.md` where they mention parameters, check lists or screen numbers; verify `grep -rniE "param-|--params|VITE_BUTTON_PARAMS" docs demo src factory checker panel/src CLAUDE.md factory-assessment.md` finds nothing stale.
- [x] 4.2 Run the whole suite (`npm run typecheck`, `npm test`, `npm run test:checker`, `npm test -w panel`), because shared fixtures and the checker changed, and verify it passes.
- [ ] 4.3 After the owner has committed the change, regenerate the demo evidence with `npm run demo` and verify the defective button is rejected, the corrected one passes, and `evidence/` lists the new check ids.
