# Proposal

## Why

An independent checker is worthless if the executor agent can edit it. The task card (`docs/project-card.md`) requires that the checker runs from a separate copy the executor cannot change, and that the mechanism is visible in the repository. A separate folder alone does not isolate (the executor has a shell), so isolation must combine placement, permissions and tamper detection.

## What Changes

- Add an isolation module that exports the checker from a pinned commit into a read-only snapshot outside the executor workspace.
- Add an integrity manifest (SHA-256 of every snapshot file) verified before the executor starts and again after it finishes, before the checker runs.
- Define the executor sandbox policy: workspace without the checker, writes only inside the workspace, scrubbed environment, no release or PR-merge capability.
- Record an isolation record per run as evidence.
- Add a tamper demonstration: a test in which a simulated executor modifies the snapshot and the run is cancelled.

## Capabilities

### New Capabilities
- `checker-isolation`: guarantees and evidence that the executor cannot alter the checker, tests or references.

### Modified Capabilities

## Impact

- New code in `factory/isolation/` (library plus a small CLI `isolation:verify`).
- New docs: `docs/isolation.md`.
- Consumed by `factory-controller`.
- External dependency on the executor's own permission mechanism (Claude Code settings); details confirmed during implementation.
