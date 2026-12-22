# Tasks

## 1. Executor output

- [x] 1.1 Capture one real `claude -p --output-format stream-json` run (a paid call, small budget) with the executor's flags; verify which flags are required and where the cost, tokens and tool calls are, and save a sanitised sample without tokens or personal paths as a test fixture. Stop and ask the owner if no cost is reported.
- [x] 1.2 Add an optional line callback to `ProcessTracker` and separate stdout from stderr when it is used; verify with tests in `factory/core/process.test.ts` and that the JSDoc describes it.
- [x] 1.3 Make `ClaudeExecutor` use the streamed output, write `executor.stream.jsonl` and `executor.log`, and return activity and usage; make `StubExecutor` return `no-model`. Verify `npm test -- factory/executors` against the fixture (reported, missing report, broken line, path outside the workspace) and that changed public code has JSDoc.

## 2. Controller and evidence

- [x] 2.1 Store `usage` per attempt and append `executor-activity` events; verify controller tests for a passed, a rejected and a stopped attempt, an older record without `usage`, and that no run file holds the token. Comments/JSDoc updated.
- [x] 2.2 Update `docs/factory.md` (executor flags, evidence layout, `executor-activity`, usage in the run record) and verify the text matches the produced files.

## 3. Panel: result screen

- [x] 3.1 Remove the changed files list, the diff, the source line, `diff.ts`, `getDiff` and the source lookup; keep the evidence links. Verify `npm test -w panel` and `npm run typecheck`, with JSDoc of `ResultScreen` updated.
- [x] 3.2 Update `docs/panel.md` (result screen, worked example, endpoint table) and verify no removed element is mentioned.

## 4. Panel: progress and cost

- [x] 4.1 Show the stages, activity indicator and elapsed time on the run screen, describe `executor-activity` events, and show pending state on buttons; verify component and store tests (including reload and an ended run) and JSDoc.
- [x] 4.2 Show cost per attempt and in total on the run and result screens; verify tests for reported, partly unknown, older run and stub, and JSDoc.
- [x] 4.3 Update `docs/panel.md` with progress and cost (and that it is an estimate) and the note of criterion 6.3 in `factory-assessment.md` without changing its score; verify the wording matches the screens.

## 5. Integration

- [x] 5.1 Build the panel and run `npm run test:e2e -w panel`; verify it passes with the removed elements asserted absent.
- [ ] 5.2 Run one real panel run with `--executor claude` and verify that activity appears while the executor works and the cost is shown.
