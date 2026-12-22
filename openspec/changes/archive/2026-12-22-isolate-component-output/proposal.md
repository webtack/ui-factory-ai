## Why

A run leaves a `factory/<run-id>` branch in the user's repository, gives the executor a copy of the whole project, and keeps no standalone copy of the component it produced. The product of the factory is a component, so a run must end with that component in one folder and leave the repository untouched.

## What Changes

- **BREAKING**: a run no longer creates a branch, commit or worktree in the project repository. Attempts are committed in a throwaway git repository inside the temporary workspace, which is deleted after the run.
- The executor workspace holds only what is needed to write and build the component: the component folder, the demo test stand and the build configuration. Factory code, specs, docs and evidence are no longer copied.
- **BREAKING**: the button carries its own label. The demo stand renders it without text, and only changes inside the component folder are kept from the executor, so everything an instruction asks for ends up in the component.
- A run whose checks passed stores the whole component folder in `runs/<run-id>/component/` (`runs/` is already git-ignored).
- The executor is asked to describe the component in `README.md` inside the component folder, so it is part of the result.
- The panel shows where the component is and lists its files.

Out of scope: `Accept` still only records the decision; nothing is copied into the project. Existing `factory/*` branches are not deleted.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accessible-button`: the label belongs to the component, not to the demo page.
- `run-evidence`: attempts are no longer committed to a run branch; a run that passed keeps the component as its result.
- `factory-run-control`: the executor is asked for a README; a README alone does not count as carrying out an instruction.
- `checker-isolation`: the workspace holds only the component's material.
- `factory-panel`: the result screen shows the component folder.

## Impact

`factory/controller.ts`, `factory/core/git.ts`, `factory/core/store.ts`, `factory/isolation/snapshot.ts`, `factory/api.ts`, the task text, `src/button/`, `demo/`, the branch `demo/defect`, `docs/button.md`, `panel/`, `docs/factory.md`, `docs/isolation.md`, `docs/panel.md`, `docs/README.md`, `CLAUDE.md`. The checker is not changed. Runs stored earlier stay readable.
