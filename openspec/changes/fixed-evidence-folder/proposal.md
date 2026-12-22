# Proposal

## Why

The committed proof of the demo lives in `runs/run-20261222-120758-b510af/`. The name is unreadable, and a new recording gets another name, so the `.gitignore` exception and every link to the record have to be edited.

## What Changes

- The demo record gets a fixed place: `evidence/` at the repository root, committed to git.
- `npm run demo` still runs in git-ignored `runs/<run-id>/`, and exports that run into `evidence/` when the demo behaved as specified. Local absolute paths are replaced by placeholders in the export.
- **BREAKING**: when `evidence/` already exists, `npm run demo` refuses to start; `--overwrite` allows replacing it. A clean clone contains the record, so the documented command becomes `npm run demo -- --overwrite`.
- Uncommitted changes under `evidence/` no longer block a run.
- The committed record moves from `runs/run-20261222-120758-b510af/` to `evidence/` with unchanged content; the `.gitignore` exception is removed.
- Ordinary factory runs keep their unique ids and stay git-ignored.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `controlled-defect-demo`: the demo exports its run into the fixed `evidence/` directory and requires `--overwrite` to replace it.
- `factory-run-control`: changes under `evidence/` do not count as an unclean working tree.

## Impact

- `scripts/demo/` (runner, new export, tests), `factory/core/git.ts` (clean tree check), `.gitignore`.
- `runs/run-20261222-120758-b510af/` moves to `evidence/`.
- `docs/`, `CLAUDE.md`, `factory-assessment.md`.
- The checker, isolation and panel are not changed.
