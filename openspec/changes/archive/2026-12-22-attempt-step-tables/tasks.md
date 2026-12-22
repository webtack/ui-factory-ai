# Tasks

## 1. Live check progress

- [x] 1.1 Print `@@check` progress lines from `checker/lib/main.mjs` (running and result), with JSDoc; verify with `npm run test:checker`, including an environment error after a result
- [x] 1.2 Read them in `factory/core/checker.ts`, keeping every stdout line in `checker.log`, and log `check-started` / `check-result` live, then correct any result that differs from the report, with JSDoc; verify with `npm test -- factory` (live order, differing report, stop)
- [x] 1.3 Update `docs/checker.md` and `docs/factory.md` with the progress lines and events; verify the examples match a real run

## 2. Edit records and code sources

- [x] 2.1 Pass edit content from the Claude stream reader and write `attempts/<n>/edits.jsonl` (cap, cut mark, nothing outside the workspace), with JSDoc; verify with tests on the stream fixture, and that events hold no content
- [x] 2.2 Serve edit records for runs and the demo record, and check and executor sources from the base commit with a block range, with JSDoc; verify with API tests covering every current check id, an unknown id, a missing commit and no path input
- [x] 2.3 Verify the demo export scrubs `edits.jsonl` with a `scripts` test
- [x] 2.4 Document the endpoints and evidence file in `docs/factory.md`; verify each example against the running API

## 3. Attempt tables

- [x] 3.1 Rebuild `panel/src/progress.ts` as ordered step rows per attempt plus the check comparison, and subscribe to the new event type, with JSDoc; verify with `progress` and `store` tests, including an old run without the new events
- [x] 3.2 Render the attempt tables and comparison on the Run, Result and Demo record pages, with verdict, duration, diff and evidence per table, with JSDoc; verify with screen tests
- [x] 3.3 Update the progress table section of `docs/panel.md`; verify it matches the screens

## 4. Code drawer

- [x] 4.1 Add the highlighter and the drawer (check, executor start, edit step, errors, keyboard close), lazy-loaded, with JSDoc; verify with screen tests and `npm run typecheck -w panel`
- [x] 4.2 Document the drawer in `docs/panel.md`; verify it matches the screens

## 5. Integration

- [x] 5.1 Extend the panel end-to-end flow to open a check's code; verify with `npm run test:e2e -w panel`
- [x] 5.2 Run `npm test`, `npm run test:checker`, `npm test -w panel` and `npm run build -w panel`, then watch one `claude` run in the panel and confirm rows appear one by one and the drawer renders under the content security policy
