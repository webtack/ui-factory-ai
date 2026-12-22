## Context

The workspace is a detached `git worktree` of the project at the base commit with `checker/` removed. The controller commits each attempt there, to `factory/<run-id>`. The checker reads `git rev-parse HEAD` of its target for the SHA in the report. Because `checker/` was removed from a full checkout, each attempt commit also records its deletion.

## Goals / Non-Goals

**Goals:** no run data in the project's `.git`; a minimal workspace; the component as a folder.

**Non-Goals:** copying the result into the project; changing the checker or its checks; keeping attempt history that git can open later.

## Decisions

1. **Throwaway repository in the temporary workspace.** Export the needed paths of the base commit (`git archive`), `git init`, commit a baseline, then commit each attempt as today. The git directory lies beside the workspace, not inside it: the executor could otherwise write git configuration that the controller would run. A `.git` pointer file exists in the workspace only while the checker runs. The SHA check, the diff and the checker stay as they are. The baseline has no `checker/`, so diffs no longer show its deletion. Alternatives: a second repository under `runs/` (more to keep, not needed for reproducible material); no git and a file hash (needs a checker change).
2. **Fixed workspace list:** `package.json`, `tsconfig.json`, `vite.config.ts`, `demo/` and the folder of the component's declared `source` (`src/button/`). `node_modules` stays a symlink; it and `dist/` are excluded through `.git/info/exclude`. `demo/` is the stand the checker clicks: a fixed part of the factory, not part of the result.
3. **Result is taken from the committed attempt**, not from the working files (the checker builds in the same folder). It is written only when the checks passed: a rejected component is not a product, and its diff is already stored per attempt.
4. **README is requested, not checked.** The task text asks for `<component folder>/README.md`. No check reads it, and the panel does not present it as verified. It is ignored when deciding that an instruction changed nothing, otherwise writing it would hide an instruction that was not carried out.
5. **The component owns its label.** `Button` renders its label when no children are given (`Зберегти` in the base version); the stand passes none and uses neutral wording for its title and counters.
6. **Only the component folder is kept.** Before the attempt is committed, anything changed outside it is restored from the baseline, so an instruction cannot be carried out in the stand, and the executor cannot alter what the checker clicks. The task text says so.
7. **Base SHA** in the run record stays the project commit the workspace was exported from. Attempt SHAs exist only as identifiers in the evidence. `branch` is no longer written.

## Risks / Trade-offs

- An attempt SHA cannot be checked out after the run → the verified files are in `component/`, and each attempt has its diff.
- An instruction that needs another page (two buttons, a new layout around them) cannot be carried out → it concerns the stand, not the component; the run shows the component unchanged or goes to a human.
- `demo/defect` differs in `Button.tsx` → it has to be rebased so the demo keeps the default label.
- The executor no longer sees `CLAUDE.md`, specs or docs → the task text states what it must produce.
- A later component may need files outside its folder → the build fails in the run, and the list is extended then.
