# Tasks

## 1. Course requirements and manifest

- [ ] 1.1 Read the course `starter.html` and record in `docs/isolation.md` how it defines isolation; verify the spec still matches, and update it if not.
- [ ] 1.2 Implement manifest creation and verification in `factory/isolation/manifest.ts` with JSDoc; verify unit tests: unchanged passes, modified/added/removed file fails.

## 2. Snapshot and workspace

- [ ] 2.1 Implement snapshot export from a pinned SHA with read-only permissions in `factory/isolation/snapshot.ts`; verify a test that the snapshot equals `git ls-tree` of `checker/` at that SHA and is not writable.
- [ ] 2.2 Implement workspace creation (worktree without `checker/`); verify a test that the workspace has no `checker/` directory.

## 3. Sandbox policy and evidence

- [ ] 3.1 Generate the per-run executor policy (allowed paths, denied actions, environment allow-list) in `factory/isolation/policy.ts`; confirm option names against current Claude Code docs and verify unit tests on the generated settings.
- [ ] 3.2 Write the isolation record and add the `isolation:verify` CLI; verify the record contains snapshot path, SHA, hashes before and after, policy and result.
- [ ] 3.3 Add the tamper test (a simulated executor edits a snapshot file) and verify the run ends with `isolation-violation`; document the mechanism, its limits and a demonstration command in `docs/isolation.md`, and verify the documented command runs.
