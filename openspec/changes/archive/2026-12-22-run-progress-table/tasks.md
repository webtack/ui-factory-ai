# Tasks

## 1. Table data

- [x] 1.1 Add a pure function that builds rows, cells, verdicts, durations, reasons and the `Change` value from attempts, events and check ids (add `startedAt` and `finishedAt` to the panel's `Attempt` type); JSDoc with an example. Verify: `npm test -w panel` covers `fixed`, `broken`, `still failing`, `=`, `not run`, `checking`, `-`, an invalid attempt and a single attempt.

## 2. Screens

- [x] 2.1 Add the progress table component with the reasons list and the executor cell, with JSDoc; verify with component tests for the scenarios of "Progress table" and "Change between attempts".
- [x] 2.2 Run screen: show the table and put the event list into a collapsed "Event log"; update the component comment. Verify: the run screen tests pass, including the activity and event-order scenarios.
- [x] 2.3 Result screen: replace the checks table with the progress table, keeping the counts line, the accessibility notice and the instruction outside the table; update the component comment. Verify: the result screen tests pass.
- [x] 2.4 Update the Run and Result sections of `docs/panel.md` with an example of the table; verify the text matches the screens and the code is commented.

## 3. Code diff

- [x] 3.1 Add a client method that reads an attempt's `diff.patch` as text (the current requests parse JSON), with JSDoc; verify with an API client test, including the error answer.
- [x] 3.2 Add the `Code diff` row and the diff view (marked lines, empty diff, load error, `-` without a commit), with JSDoc; verify with component tests for the scenarios of "Code diff per attempt".
- [x] 3.3 Update `docs/panel.md`: remove the statements that the panel shows no diff and no file contents, and describe the diff with an example; verify the text matches the screens and the code is commented.

## 4. Evidence

- [x] 4.1 Add the `Evidence` row and open the files in the viewer used for diffs; replace the three evidence links on the result screen; JSDoc. Verify with component tests for the scenarios of "Attempt evidence in the panel".
- [x] 4.2 Update `docs/panel.md` for the evidence row with an example; verify it matches the screens and the code is commented.

## 5. Demo record

- [x] 5.1 Add the read-only `/demo` routes to `factory/api.ts` with JSDoc; verify with `npm test -- factory` covering record read, refused `executor.log`, no record and refused writes.
- [x] 5.2 Add the `Demo record` page (`#demo`) reusing the table and viewer, with JSDoc; verify with component tests for the scenarios of "Demo record page".
- [x] 5.3 Update `docs/panel.md` and `docs/demo.md` (page and routes, with an example); verify the text matches the screens and the code is commented.

## 6. Look

- [x] 6.1 Restyle the panel as in design.md (variables, header with navigation, tables, status pills, buttons, fields, diff and evidence viewer, narrow screens), commenting the palette in the stylesheet. Verify: `npm test -w panel` passes, every screen is checked in a screenshot at 1440 and 390 px wide without horizontal page scroll, and text and status colors reach 4.5:1.
- [x] 6.2 Update the panel description in `docs/panel.md` (header and navigation); verify it matches the screens.

## 7. Integration

- [x] 7.1 Update `panel/e2e/flow.spec.ts` for the table and verify `npm test -w panel`, `npm test -- factory`, `npm run typecheck`, `npm run build -w panel` and `npm run test:e2e -w panel` pass.
