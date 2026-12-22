# Tasks

## 1. Clean tree check

- [x] 1.1 Exclude `evidence/` from `dirtyFiles` in `factory/core/git.ts`; add tests (only `evidence/` dirty: not refused; anything else dirty: refused). Verify: `npm test -- factory` passes; JSDoc states the exclusion.
- [x] 1.2 Update the clean tree wording in `docs/factory.md` and `docs/panel.md`. Verify: both name the `evidence/` exception.

## 2. Demo export

- [x] 2.1 Add `scripts/demo/export.ts`: build the copy under `.factory/` without `preview/`, replace local paths, rename over `evidence/`. Verify: unit tests for path replacement, preview exclusion and removal of old files; public functions have JSDoc with `@example`.
- [x] 2.2 Add `--overwrite` to `scripts/demo/run-demo.ts`: refuse when `evidence/` exists without it, export only when there are no problems, print the `evidence/` path. Verify: `npm test -- scripts` covers refusal (no run created), replacement and the unchanged record after a failed demo; options and functions are commented.
- [x] 2.3 Update `docs/demo.md`: the command, the `--overwrite` option, how to read `evidence/`, how to restore the committed record, and updating quoted SHAs after a new recording. Verify: the examples match the program output.

## 3. Move the committed record

- [x] 3.1 `git mv runs/run-20261222-120758-b510af evidence`; in `.gitignore` remove the run exception and add `!evidence/**/*.log`. Verify: `git status` shows renames only for the record, `git check-ignore evidence/events.jsonl evidence/attempts/1/checker.log` prints nothing, and `runs/` is ignored.
- [x] 3.2 Replace the record's paths in `docs/README.md`, `docs/demo.md`, `docs/isolation.md`, `docs/submission-checklist.md`, `docs/pull-request.md`, `docs/video-script.md` (if it names the path), `factory-assessment.md` and `CLAUDE.md`; keep the recorded checker commands as they ran. Verify: every `evidence/` path named in these files exists, and `grep -rn "runs/run-2026"` finds only recorded commands.
