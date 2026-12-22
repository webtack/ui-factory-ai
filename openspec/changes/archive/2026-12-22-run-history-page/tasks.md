# Tasks

## 1. Run list API

- [x] 1.1 Extend `GET /runs` in `factory/api.ts` with `createdAt`, `instruction`, `active` and `{id, unreadable: true}` for a record that cannot be read, with English JSDoc; verify with new cases in `factory/api.test.ts` (fields, run in progress, corrupt `run.json`, no runs) via `npm test -- factory/api.test.ts`
- [x] 1.2 Update the `GET /runs` row in `docs/factory.md`; verify it matches the response asserted by the tests

## 2. Panel pages

- [x] 2.1 Add `listRuns()` and its types to `panel/src/api.ts` and the fake in `panel/src/fake.ts`, with comments; verify with a case in `panel/src/api.test.ts` via `npm test -w panel`
- [x] 2.2 Add the runs screen, the `#runs` route, the `Runs` header link and styles, with JSDoc; verify with cases in `panel/src/screens.test.tsx` (newest first, status wording, no runs, load error, unreadable row, interrupted mark) via `npm test -w panel`
- [x] 2.3 Show a loading message while a selected run has no data yet, with a comment; verify with cases for opening a `passed-awaiting-human` and a decided run from the list and for the loading state
- [x] 2.4 Extend `panel/e2e/flow.spec.ts` to find the accepted run on the `Runs` page and open it; verify with `npm run test:e2e -w panel`
- [x] 2.5 Describe the `Runs` page, the interrupted mark and the header links in `docs/panel.md`, with an example; verify against the running panel and that code is commented

## 3. Integration check

- [x] 3.1 Run `npm run typecheck` and `npm run build -w panel`, then open the `Runs` page of `factory serve` over the existing `runs/` and open one run from it; verify both commands pass and the run is shown
