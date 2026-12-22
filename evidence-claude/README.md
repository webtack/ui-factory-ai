# Evidence: one run with the real `claude` executor

Run `run-20261222-081610-8e897b` of 2026-12-22 (`claude` 2.1.355), instruction `Label the button "Pay"`, limit $5.

| Executor | Verified commit | Checker | Final status |
| --- | --- | --- | --- |
| exit 0 after 23 s, first attempt | `67199bf94f88` | all 8 checks passed | `passed-awaiting-human` (**not accepted**, nobody decided) |

The executor changed `demo/main.tsx`, `src/button/Button.tsx`, `src/button/Button.test.tsx` and `docs/button.md`. That the label is what the instruction asked for is not verified by any check.

## How it was produced

`npm run factory -- serve --budget 5 --executor claude` in a throw-away clone of the working tree, with the change `make-instruction-runs-honest` committed there only. So the base commit `9a8862733...` and the attempt commit do not exist in this repository, and `diff.patch` is the record of what changed (it also shows the removal of `checker/`, which the executor's workspace does not have). The card was approved through the API with the owner's consent to the run.

## Contents

- `run.json`, `events.jsonl`, `card.json`, `approval.json`: the controller record.
- `attempt-1/`: `sha.txt`, `task.md`, `executor.log`, `checker.log`, `isolation-record.json`, `diff.patch`, `report/`. The generated settings file and the preview build are left out.

The model token was passed to the executor and appears in none of these files. The executor's own tests are not run by the factory; `npm test -- src` was run by hand on the attempt commit and passed (5 tests).
