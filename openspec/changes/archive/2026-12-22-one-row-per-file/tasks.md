# Tasks

## 1. Record whole changed files

- [x] 1.1 Write `full.patch` for every committed attempt (`factory/core/git.ts`, `factory/controller.ts`) and serve it as attempt evidence (`factory/api.ts`), with English comments and JSDoc; verify with `npm test -- factory` covering a one-line change in a long file, the comparison of attempt 2 with attempt 1, and reading it over the API for a run and the demo record.
- [x] 1.2 Document `full.patch` in `docs/factory.md` (run directory layout, API) and `docs/demo.md` (record contents); verify the pages match the files of a run.

## 2. One row per file

- [x] 2.1 Merge the actions of one path into one row in `panel/src/progress.ts`, with JSDoc; verify with `npm test -w panel` covering read then edits, two attempts and an action without a path.
- [x] 2.2 Add the loader row to the latest table of an active run (`progress.ts`, `ProgressTable.tsx`, `styles.css`), with JSDoc and English comments; verify with `npm test -w panel` covering executing, checking, preparing a fix, an earlier table and an ended run.
- [x] 2.3 Update the progress table description (merged rows and the loader row) and example in `docs/panel.md`; verify it matches the panel.

## 3. Whole file in the drawer

- [x] 3.1 Show the section of `full.patch` for the row's file in `CodeDrawer.tsx` as a diff with line numbers, highlighting and the first change in view, open it only for committed attempts, and remove the unused `diff` dependency; verify with `npm test -w panel` covering changed, new, unchanged and unrecorded files and markup shown as text. Include JSDoc and English comments.
- [x] 3.2 Show the distinct remarks of the file's edits, with JSDoc; verify with `npm test -w panel` covering two remarks, a shared one, none and a load error.
- [x] 3.3 Update the code drawer section of `docs/panel.md`; verify it describes the new view and its limits (committed attempts only, earlier runs).

## 4. Integration

- [x] 4.1 Update `panel/e2e/` and verify `npm run build -w panel`, `npm run test:e2e -w panel` and `npm run typecheck` pass.
