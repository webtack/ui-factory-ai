# Design

## Context

The change `keep-evidence-in-runs` removed the earlier `evidence/` export and committed one run directory through a `.gitignore` exception. Its local paths were replaced by hand. The controller refuses to start when `git status --porcelain` reports anything (`dirtyFiles` in `factory/core/git.ts`), so a demo that rewrites a committed directory would block the next run.

## Goals / Non-Goals

**Goals:** a committed record under a name that never changes; replacing it only on explicit request.

**Non-Goals:** changing run ids or the run layout; a fixed directory for ordinary runs; recording a new run as part of this change.

## Decisions

- **Export a copy, do not move the run.** The run stays in `runs/<run-id>/`, so `factory decide` and `status` keep working on it. `evidence/` has the same layout as a run directory, without `preview/`. Alternative: a run id `evidence`; rejected, it breaks the `run-` id rule used by the store and the preview server.
- **Refuse before running.** Without `--overwrite`, an existing `evidence/` stops the demo with exit code `2` before a run is created.
- **Replace only on success.** The export is built under git-ignored `.factory/` and renamed over `evidence/` only when the demo has no problems. A failed or crashed demo leaves the old record.
- **The export replaces local paths** in every file: the repository root by `<repo>`, the temporary directory by `<tmp>`, the home directory by `<home>`, longest match first, including resolved symlink forms. This replaces the manual step.
- **Ignore `evidence/` in the clean tree check** for every run, through a git pathspec exclusion. Its files are not part of the workspace or the checker snapshot, which are both built from the commit. Alternative: require a commit between two demo runs; rejected, it makes `--overwrite` useless for repeated recording.
- **Move the existing record** with `git mv`. Its SHAs, hashes and verdicts stay valid, so documents change only their paths. Recorded commands keep the `runs/<run-id>/` path they really used.

## Risks / Trade-offs

- [A fresh clone needs `--overwrite` and then shows changes in `evidence/`] -> documented; `git restore evidence && git clean -fd evidence` brings the committed record back.
- [A new recording has other SHAs than the submission files quote] -> `docs/demo.md` says to update them before committing a new record.
- [A path outside the three replaced roots gets into the export] -> the owner reviews the diff before committing, as `docs/submission-checklist.md` already asks.
- [The committed run no longer appears in the panel's run list on a fresh clone] -> accepted.
