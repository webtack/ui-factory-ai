# Checker isolation

The executor agent must not be able to change the independent checker, its tests or its references. This page describes the mechanism in `factory/isolation/`, what it guarantees and, just as important, what it does not.

## What the course requires

The course starter page (`starter.html`) says that the executor works in a separate workspace without access to `control/`, `runs/`, secrets or network beyond allowed services, that **a separate directory without OS restrictions does not provide isolation**, and that when no suitable environment exists the work must be limited to training data and the limitation must be stated. The project follows this reading: a separate folder is only one layer, so isolation combines placement, permissions and tamper detection, and the limits are stated below. The page also notes that Node `--permission` is not a hardened sandbox, so it is not used as one here.

## Mechanism

1. **Read-only snapshot.** The checker is exported from a pinned commit (`git archive <sha> checker`) into `<repo>/.factory/snapshots/<sha>/checker/` (git-ignored) and made read-only. It lives inside the controller's checkout, so it still resolves Playwright and axe-core from the root `node_modules`.
2. **Integrity manifest.** A SHA-256 list of every snapshot file, the root `package.json`, `package-lock.json` and the installed `package.json` of `@playwright/test`, `playwright`, `playwright-core`, `@axe-core/playwright` and `axe-core`, plus a root hash over the list. It is stored beside the snapshot (`manifest.json`). Creating a snapshot fails if the working copy of `package.json` or the lockfile differs from the pinned commit.
   Every checker file is covered, including `component.json` (a component's id, label and source) and the self-test fixtures, so **any change to the checker changes the digest**. The snapshot and manifest belong to a commit: after a checker change is committed, the next run (or `npm run isolation:verify -- snapshot --sha HEAD`) creates the snapshot for the new commit and prints its new root hash. Runs recorded earlier (for example `runs/run-20261222-120758-b510af/`) keep the digest of the checker they used.
3. **Checker digest.** The run's digest is either supplied by the caller (`--checker-digest`, a root hash a human reviewed; source `supplied`) or, when none is given, computed by the controller from the snapshot of `HEAD` at run creation (source `auto`). A run does not start when the computed hash differs from its digest, and the digest is never refreshed during a run. An `auto` digest identifies the checker version that was used; it is **not** a review: a weakened checker that was committed produces a matching `auto` digest. Pass `--checker-digest` to pin a checker you reviewed. Both the run record and the isolation record state the source.
4. **Verification twice.** The manifest is verified before the executor starts and again after it finishes, before the checker runs. Any modified, added or removed file ends the run with `isolation-violation` and the checker does not run.
5. **Workspace with the component's material only.** The executor works in a temporary folder that holds the component folder, the demo stand and the build configuration of the pinned commit ([factory.md](factory.md#workspace)). The checker, the factory, the specs and the evidence are not there. The run's git directory lies outside it, so the executor cannot write git configuration or hooks that the controller would run; any `.git` it creates is deleted unread.
6. **Executor policy.** Per run, Claude Code settings are generated (`permissions.allow/deny`, `sandbox.enabled`, `sandbox.failIfUnavailable`, `sandbox.filesystem.allowWrite/denyWrite/denyRead`, `sandbox.network.allowedDomains`; option names checked against the Claude Code settings reference): writes are allowed only in the workspace; writing to the repository and the snapshot is denied; reading and editing the snapshot, `.factory/` and `runs/` is denied; `git push`, `gh pr merge`, `gh release` and `npm publish` denied, no network domains by default. The executor process gets a scrubbed environment (`PATH`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TMPDIR` plus variables named explicitly, plus what the factory sets for `claude`, below).
   - **Tools.** The `claude` executor is given `Read`, `Edit`, `Write`, `Glob` and `Grep` only (`--tools`), no MCP server, including one configured in the workspace (`--strict-mcp-config`), and nobody answers a permission prompt (`--permission-prompts none`). It has no shell or other code-running tool. `--permission-mode acceptEdits` is passed, but in a real run (2.1.355) Claude Code replaced it with `default` because the scrub variable below is set, so what allows an edit is the `Edit(<workspace>/**)` rule of the generated settings.
   - **Model token.** It receives `CLAUDE_CODE_OAUTH_TOKEN` from the factory's environment or else from the `env` section of your Claude Code settings (no other value is read from that file), and `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`, which asks Claude Code to remove credentials from the commands it starts, such as hooks declared by project settings in the workspace ([environment variables](https://code.claude.com/docs/en/env-vars)). The run record, event log, isolation record and generated attempt files hold the variable's name, never its value.
7. **Isolation record.** Every run writes `isolation-record.json` to its evidence directory: snapshot path, SHA, approved digest and its source (`approvedDigestSource`), root hash before and after, the policy in force, the result (`verified`, `isolation-violation` or `digest-mismatch`), the differing files and the limits.

## Limits

- Separation between the executor and the checker under the same operating-system user is **detection, not a sandbox**. `chmod` can be undone by the same user; the manifest makes that visible after the fact.
- The manifest does **not** cover browser binaries, the Node runtime or the operating system.
- The executor shares the host and the root `node_modules` of the checkout; tampering with them is possible but changes the manifest.
- The executor CLI holds its own model credential, so "no secrets" is not absolute. Removing it from subprocesses is done by Claude Code and was not verified by this project. `executor.log` holds whatever the CLI prints; the factory does not filter it.
- The tool list is enforced by Claude Code, not by this project.
- The permission and sandbox settings are enforced by Claude Code, not verified by this project; the sandbox may be unavailable on some systems (`failIfUnavailable` makes Claude Code refuse to start then).
- Stronger separation (another OS user, mounts, a container) is out of scope for now.

## Usage

Requires a clean `package.json` and `package-lock.json` (equal to the pinned commit).

```
# Export the checker at a commit and print the root hash for human approval
npm run isolation:verify -- snapshot --sha HEAD

# Later: verify the snapshot against its manifest and the approved digest
npm run isolation:verify -- verify --sha HEAD --checker-digest <root hash>
```

Exit codes: `0` verified, `1` digest mismatch or tampering, `2` usage or environment error. Example output of a tampered snapshot:

```
isolation-violation: modified=snapshot/run.mjs added= removed=
```

Library entry points: `createSnapshot`, `createWorkspace`, `generatePolicy`, `runGuarded` (digest check, executor, verification, checker, record) in `factory/isolation/`.

## Demonstration: a tampering executor is caught

The tamper test simulates an executor that rewrites a snapshot file with `chmod` and a write. The run ends with `isolation-violation`, the checker does not run and the record lists the file:

```
npm test -- factory/isolation/tamper
```

The other isolation tests run with `npm test -- factory/isolation`. They use a throw-away git repository, so they do not touch your checkout.
