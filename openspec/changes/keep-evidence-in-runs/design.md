# Design

## Context

`scripts/demo/evidence.ts` copies `runs/<id>/` into `evidence/` under the names `defective/` and `corrected/` and adds `INDEX.md`, `index.json`, `command.txt` and `manifest-hash.txt`. The command and the hash are already in `run.json`. The source SHA of `demo/defect` and the seeded-defect statement are recorded only by the export, so they need a new home. `evidence-claude/` was assembled by hand.

## Goals / Non-Goals

**Goals:** one place and one layout for run records; a committed proof of both outcomes.

**Non-Goals:** changing what the controller or checker records; rewriting git history.

## Decisions

- **One summary file, `runs/<id>/demo.md`**, written by the demo. It replaces `INDEX.md`; `index.json`, `command.txt` and `manifest-hash.txt` are dropped because `run.json` holds the data. Alternative: print only to the terminal; rejected, the source SHA of the defect would be lost.
- **Commit one demo run through a `.gitignore` exception.** `runs/` becomes `runs/*`, followed by `!runs/<run-id>/`, an exclusion of `runs/*/attempts/*/preview/` and `!runs/<run-id>/**/*.log`. Git cannot re-include a path under an excluded directory, hence `runs/*`. Alternative: no committed record; rejected, the homework's automated reviewer runs no code and the pull request template asks for a path to the proof.
- **Local paths are replaced by hand** (`<repo>`, `<tmp>`) in the committed copy, once, as was done for `evidence/`. Alternative: relative paths written by the controller and checker; rejected, paths also come from tool output in the logs, and a checker change alters the digest.
- **The `claude` run is not committed.** The assignment does not ask for it.

## Risks / Trade-offs

- [The committed record is edited after the run] -> only path prefixes change; `docs/demo.md` says so. SHAs, verdicts and hashes are untouched.
- [Attempt commits are not reachable from any branch, so their SHAs cannot be checked out] -> unchanged from `evidence/`; `diff.patch` records the content and the source SHAs are reachable.
- [A later demo run produces other SHAs than the committed record] -> the docs say to compare verdicts, failed checks, source SHAs and the manifest hash.
- [The committed run appears in the panel's run list on a fresh clone] -> accepted; it is a finished run and does not block new ones.
- [`run-demo` base commit must exist in the fork] -> record the run only after the code change is committed, and push `demo/defect`.
