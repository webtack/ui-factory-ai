# Proposal

## Why

Starting a run from the panel requires pasting the checker's root hash that was printed by a separate terminal command (`npm run isolation:verify -- snapshot --sha HEAD`). The step is easy to get wrong and breaks the flow of the panel. Today the system compares the computed hash only with the value the user supplied; it keeps no list of previously approved hashes, so the manual copy does not add a review that the system can check. The in-run protection (the manifest verified before and after the executor) does not depend on where the digest came from.

## What Changes

- When a run is created without an explicit checker digest, the controller exports the checker snapshot of the base commit (`HEAD`) itself and uses its manifest root hash as the run's digest.
- The run record and the isolation record state where the digest came from: `supplied` (given by the caller) or `auto` (computed by the controller).
- The panel's Order screen no longer asks for the digest. It shows the digest and its source read-only once the run exists.
- The CLI and the API keep the optional explicit digest (`--checker-digest`, `checkerDigest`); when given, it is compared exactly as today.
- Documentation states plainly that an `auto` digest records which checker was used but does not prove that a human reviewed it.

Out of scope: a store of previously approved digests, comparing a digest with the last run, a snapshot button, and any change to the manifest, the policy or the checker.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `checker-isolation`: the "Approved checker digest" requirement allows the digest to be computed by the controller when no human-supplied digest is given, and requires the source to be recorded.
- `factory-panel`: the "Order screen" requirement no longer includes entering a checker digest and shows the digest with its source.

## Impact

- `factory/controller.ts` (`createRun`, start-time check), `factory/api.ts` (`checkerDigest` becomes optional), `factory/cli.ts` (`--checker-digest` becomes optional), `factory/isolation/record.ts` (source field).
- `panel/src/OrderScreen.tsx`, `panel/src/api.ts`, and the panel tests.
- `docs/factory.md`, `docs/panel.md`, `docs/isolation.md`, `docs/README.md`.
