## Context

The digest is stored on the run at creation (`createRun`) and compared with the computed manifest root hash at start (`controller.ts`, `assertApprovedDigest`). Nothing stores previously approved digests, so today the comparison only checks that the caller copied the printed hash correctly. The protection inside a run is separate: the manifest is verified before and after the executor and any change ends the run as `isolation-violation`.

## Decisions

1. **Optional digest, controller computes it.** `createRun` accepts `checkerDigest?`. If absent, it requires a clean tree, creates (or reuses) the snapshot of `HEAD` with `createSnapshot`, and stores the manifest root hash with `checkerDigestSource: 'auto'`. If present, behaviour is unchanged and the source is `supplied`.
2. **Same check at start.** The start-time comparison is unchanged, so a checker file changed between creation and start still ends in a refusal.
3. **Record the source.** `run.json` and `isolation-record.json` gain `checkerDigestSource`, so an `auto` digest is never mistaken for a reviewed one.
4. **Panel shows, does not ask.** The digest input is removed from the Order screen; the run's digest and source are displayed after creation.
5. **Honest wording.** Docs say an `auto` digest records the checker used and does not prove human review. A stored approvals list is a possible later change and is out of scope.

## Risks and trade-offs

- A checker weakened and committed before the run produces a matching `auto` digest. Mitigation: the source is recorded and shown; a human can still pass `--checker-digest` explicitly.
- Creating a snapshot at run creation writes to the git-ignored `.factory/`; it fails when `package.json` or the lockfile differ from the commit, and the error is returned to the caller like other refusals.
