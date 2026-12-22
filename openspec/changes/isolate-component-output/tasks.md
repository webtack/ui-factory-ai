## 1. Workspace without traces in the project

- [x] 1.1 Build the workspace from the listed paths of the base commit in a temporary git repository with a baseline commit, replacing the worktree and the run branch (`factory/isolation/snapshot.ts`, `factory/core/git.ts`, `factory/controller.ts`); stop writing `branch`, keep old records readable. Verify with `npm test -- factory`: workspace contents, unchanged project refs and worktrees, diff without `checker/`, old run still read. JSDoc updated.
- [x] 1.2 Update `docs/factory.md`, `docs/isolation.md` and the layout notes in `CLAUDE.md` to the new workspace; verify no `docs/` page mentions the run branch or worktree.
- [x] 1.3 Verify `npm test -- scripts` and `npm run demo`: the defect is rejected and the corrected version passes.

## 2. Component result and README

- [x] 2.1 Ask for the component's `README.md` in the task text and ignore it in the "nothing changed" rule; verify with `npm test -- factory`, including the README-only case. JSDoc updated.
- [x] 2.2 Write `component/` from the verified attempt commit when the checks pass; verify with `npm test -- factory`: all component files for a passed run, none for a rejected one. JSDoc updated.
- [x] 2.3 Document the result folder and how to use it, with an example, in `docs/factory.md` and `docs/README.md`; verify the documented command runs as written.

- [x] 2.4 Give `Button` its own label (`src/button/`), render it without text in `demo/` with neutral title and counter wording, and rebase `demo/defect`; verify with `npm test -- src/button` and `npm run demo`. JSDoc and `docs/button.md` updated.
- [x] 2.5 Keep only the component folder of an attempt and say so in the task text; verify with `npm test -- factory`: a changed stand file is restored, and a stand-only change counts as nothing changed. JSDoc and `docs/factory.md` updated.

## 3. Panel

- [x] 3.1 Return the result folder and file list from the API and show them on the result screen; verify with `npm test -- factory`, `npm test -w panel` and `npm run test:e2e -w panel`. JSDoc updated.
- [x] 3.2 Update `docs/panel.md`; verify it matches the screen.

## 4. Integration

- [x] 4.1 Run the order "a red button labelled Видалити" with `--executor claude` and verify the label and colour are in `component/` with a README, a working preview, and no new branch in the project.
