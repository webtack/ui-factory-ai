# Design

## Context

The executor is a Claude Code process with shell access (see `factory-controller`). Anything it can write, it can change; a different directory is not a boundary by itself. The course starter notes the same point. Requirements are in the spec; this document covers the mechanism.

## Goals / Non-Goals

**Goals:**
- Prevention (placement, permissions) plus detection (hash verification) so that a failed prevention is still visible.
- Evidence a reviewer can read in the repository and in the run record.

**Non-Goals:**
- Defending against a malicious operator or a compromised host.
- Container, VM or separate-OS-user isolation in v1.

## Decisions

- **Snapshot location:** `<repo>/.factory/snapshots/<sha>/checker/` (git-ignored), inside the controller's checkout and outside the executor workspace, so Node resolves `@playwright/test` and `@axe-core/playwright` from the root `node_modules`. Created by `git archive <sha> checker | tar -x`, then `chmod -R a-w`. Alternatives rejected: a git worktree of the repo (carries the whole source tree and a `.git` link the executor could write through); a location under `~/.ui-factory/` with its own `node_modules` (a second install for no gain in real protection).
- **Executor workspace:** a `git worktree` at the base SHA with `checker/` removed from it, so the checker is simply absent.
- **Permissions:** the controller generates per-run Claude Code settings: allowed tools limited to the workspace, deny rules for paths outside it, and the sandbox option if available. The exact option names are unconfirmed and must be checked against current Claude Code documentation during implementation.
- **Manifest scope:** sorted `(relative path, sha256)` list plus a root hash over the snapshot files, root `package.json`, `package-lock.json` and the installed `package.json` of each checker dependency (`@playwright/test`, `playwright`, `playwright-core`, `@axe-core/playwright`, `axe-core`), taken at the pinned SHA. Stored beside the snapshot and copied into the run evidence. Verified before and after the executor phase. Not covered: browser binaries, Node and the operating system.
- **Approved digest:** the root hash is passed to the controller as a separate input (`--checker-digest`) that a human reviewed. The controller refuses to start on a mismatch and never refreshes the digest to rescue a run; a new checker version needs a new approval.
- **Environment:** the executor is spawned with an allow-list (`PATH`, locale, a temp dir); no tokens other than the model credential the CLI itself needs.
- **Course requirements:** before implementing, read the course `starter.html` and confirm the mechanism satisfies its isolation wording; adjust the spec if it asks for more.

## Risks / Trade-offs

- The executor CLI needs its own model credential, so "no secrets" is not absolute → the credential is held by the CLI process, not exposed in the allow-listed environment; the limit is stated in `factory-assessment.md`.
- Permission option names may differ from assumptions → the hash verification still detects tampering.
- `chmod` is bypassable by the same user → this is why verification exists; it is detection, not proof of prevention. Same-user separation is not a sandbox; stronger separation (another OS user, mounts, a container) is a Non-Goal for v1 and is stated in `docs/isolation.md`.
- The executor shares the host and the root `node_modules` of the checkout, so tampering with them is possible but visible through the manifest; the executor workspace is a separate worktree with its own install.
