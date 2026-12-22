# Tasks

## 1. Factory

- [x] 1.1 Move the defect injection from `scripts/demo/run-demo.ts` to a shared module in `factory/`, with English comments and JSDoc; verify `npm test -- scripts factory` passes.
- [x] 1.2 Add `seedDefect` to the configuration and `--seed-defect` to the CLI (usage text included), refusing a non-stub executor and a missing branch for `run` and `serve`, with JSDoc; verify with tests for both refusals and exit code 2.
- [x] 1.3 In seeded mode inject the defect in every attempt, record `seededDefect` at start, report it in the executor setup and print it in the CLI, with JSDoc; verify a test run ends `handed-to-human` after three failed attempts and an ordinary run has no record of a defect.
- [x] 1.4 Document the flag in `docs/factory.md` with an example and its refusals; verify `npm run factory -- run --yes --seed-defect` behaves as written (three `failed` attempts, `focus-reachable` in the reports).

## 2. Panel

- [x] 2.1 Show the `Seeded defect` label on the order, card, run and result screens and mark seeded runs in the history (include the field in `GET /runs`), with JSDoc; verify tests in `npm test -- factory` and `npm test -w panel` cover the scenarios of the delta spec.
- [x] 2.2 Document the label in `docs/panel.md`; verify through `npm run factory -- serve --seed-defect` in a browser that a new run shows the label and ends with three failed attempts.

## 3. Video script and status

- [x] 3.1 Add the give-up step to `docs/video-script.md` (preparation command, narration stating the defect is seeded), keeping the total under 3 minutes; verify the time column and the word count.
- [x] 3.2 Update the Status and `factory/` notes in `CLAUDE.md`; verify `npm run typecheck` and `npm run test:e2e -w panel` pass.
