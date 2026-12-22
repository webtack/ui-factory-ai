# Tasks

## 1. Record the remark

- [x] 1.1 Read `text` and `thinking` blocks in `factory/executors/claude-stream.ts` and pass the current remark with each requested edit (`types.ts`), with English comments and JSDoc; verify with `npm test -- factory/executors`: a remark shared by two edits, blank blocks ignored, no remark, the existing fixture run.
- [x] 1.2 Store `remark` and `remarkCut` in the edit record (`factory/core/edits.ts`, `factory/controller.ts`) with the 4 KB limit, commented; verify with `npm test -- factory/core factory/controller factory/api`: the limit, a record without a remark, the API returns it, and the event log holds no remark.
- [x] 1.3 Update `docs/factory.md` (the `edits.jsonl` example and its fields, what the factory takes from the stream, the API row); verify the example matches a record written by the tests.

## 2. Show the diff and the remark

- [x] 2.1 Add the `diff` package to the `panel` workspace and show the requested change as one highlighted diff with `-` and `+` in `panel/src/CodeDrawer.tsx` and `styles.css`, with comments and JSDoc; verify with `npm test -w panel`: changed, unchanged and added lines, a whole-file write, markup shown as text.
- [x] 2.2 Show the `Executor said` block (`panel/src/api.ts`, `CodeDrawer.tsx`), keeping the existing notices, commented; verify with `npm test -w panel`: with a remark, without one, and cut remarks and cut content each noted.
- [x] 2.3 Update `docs/panel.md` (the drawer table, and the sentence saying the agent's conversation is never shown, which now excludes the remark); verify the text matches the drawer.

## 3. Integration

- [x] 3.1 Run `npm run typecheck`, `npm run build -w panel` and `npm run test:e2e -w panel` and verify they pass.
