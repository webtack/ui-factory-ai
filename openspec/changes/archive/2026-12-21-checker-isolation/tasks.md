# Tasks

## 1. Course requirements and manifest

- [x] 1.1 Read the course `starter.html` and record in `docs/isolation.md` how it defines isolation; verify the spec still matches, and update it if not.
- [x] 1.2 Implement manifest creation and verification in `factory/isolation/manifest.ts` with JSDoc, covering snapshot files, the lockfile, root `package.json` and the installed manifests of the checker dependencies, plus comparison with the approved digest; verify unit tests: unchanged passes, modified/added/removed file fails, a digest mismatch refuses to start.

## 2. Snapshot and workspace

- [x] 2.1 Implement snapshot export from a pinned SHA with read-only permissions into `<repo>/.factory/snapshots/<sha>/checker/` in `factory/isolation/snapshot.ts`; verify a test that the snapshot equals `git ls-tree` of `checker/` at that SHA, is not writable and can run `node run.mjs --help` using the root `node_modules`.
- [x] 2.2 Implement workspace creation (worktree without `checker/`); verify a test that the workspace has no `checker/` directory.

## 3. Sandbox policy and evidence

- [x] 3.1 Generate the per-run executor policy (allowed paths, denied actions, environment allow-list) in `factory/isolation/policy.ts`; confirm option names against current Claude Code docs and verify unit tests on the generated settings.
- [x] 3.2 Write the isolation record and add the `isolation:verify` CLI; verify the record contains snapshot path, SHA, hashes before and after, policy and result.
- [x] 3.3 Add the tamper test (a simulated executor edits a snapshot file) and verify the run ends with `isolation-violation`; document the mechanism, the approved digest, its limits (detection, not a sandbox; what the manifest does not cover) and a demonstration command in `docs/isolation.md`, and verify the documented command runs.
