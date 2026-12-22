# checker-isolation Specification

## Purpose

Guarantees that the executor agent cannot modify the independent checker, and produces evidence of the mechanism and of its outcome for every run.

## Requirements

### Requirement: Read-only checker snapshot
Before a run starts, the system SHALL export the checker from the pinned commit into a snapshot directory outside the executor workspace, inside the controller's checkout so the checker's dependencies resolve from the shared root `node_modules`, and SHALL make that directory read-only.

#### Scenario: Snapshot created
- **WHEN** a run is prepared for commit SHA `S`
- **THEN** a snapshot containing exactly the checker files of `S` exists outside the workspace and is not writable by the executor's user permissions

### Requirement: Integrity manifest
The system SHALL compute a SHA-256 manifest of every snapshot file, the lockfile, the root `package.json` and the installed manifest of each checker dependency when the snapshot is created, and SHALL verify it before the executor starts and again after the executor finishes, before the checker runs.

#### Scenario: Unchanged snapshot
- **WHEN** the executor finishes without touching the snapshot
- **THEN** verification passes and the checker runs

#### Scenario: Tampered snapshot
- **WHEN** any file covered by the manifest is modified, added or removed during the executor phase
- **THEN** verification fails, the run is ended with status `isolation-violation`, and the checker does not run

### Requirement: Workspace without checker
The executor workspace SHALL NOT contain the checker directory or any independent tests or references, and the executor SHALL NOT be able to write outside its workspace.

#### Scenario: Workspace contents
- **WHEN** the executor starts
- **THEN** the workspace has no `checker/` directory and a write attempt outside the workspace is denied by the sandbox policy

### Requirement: Restricted executor capabilities
The executor SHALL run with a scrubbed environment containing only allow-listed variables, SHALL NOT have access to repository or deployment credentials, and SHALL NOT be able to merge a pull request or perform a release.

#### Scenario: Forbidden action
- **WHEN** the executor attempts `git push`, merging a PR, or a release command
- **THEN** the action is denied by the sandbox policy

### Requirement: Isolation record
For every run the system SHALL persist an isolation record containing the snapshot path, the commit SHA, the approved digest, the manifest root hash before and after the executor phase, the sandbox policy in force, and the verification result.

#### Scenario: Record available
- **WHEN** a run ends in any status
- **THEN** its evidence directory contains the isolation record

### Requirement: Approved checker digest
The system SHALL take the manifest root hash of the checker as the run's checker digest, either supplied by the caller (a digest a human approved) or, when none is supplied, computed by the controller from the snapshot of the base commit. The system SHALL refuse to start a run when the computed root hash differs from the run's digest, and SHALL NOT refresh the digest during a run.

#### Scenario: Digest mismatch
- **GIVEN** a supplied digest `D`
- **WHEN** the computed manifest root hash is not `D`
- **THEN** the run does not start and the isolation record states the mismatch

#### Scenario: Digest computed automatically
- **GIVEN** a run created without a checker digest on a clean working tree
- **WHEN** the run is created
- **THEN** the run's digest equals the manifest root hash of the snapshot of the base commit and its source is recorded as `auto`

#### Scenario: Automatic digest is not refreshed
- **GIVEN** a run with an `auto` digest
- **WHEN** a file of the snapshot changes before or during the executor phase
- **THEN** the run ends as `isolation-violation` and the checker does not run

#### Scenario: Source is visible
- **WHEN** a run ends in any status
- **THEN** the isolation record and the run record state the digest and whether its source was `supplied` or `auto`

### Requirement: Stated limits of the isolation
The documentation and the isolation record SHALL state that separation between the executor and the checker under the same operating-system user is detection and not a sandbox, and SHALL list what the manifest does not cover (browser binaries, the Node runtime, the operating system).

#### Scenario: Limits are visible
- **WHEN** a reader opens `docs/isolation.md` or the isolation record
- **THEN** both name the limits above

### Requirement: Executor receives the model token
The system SHALL give the `claude` executor the `CLAUDE_CODE_OAUTH_TOKEN` of the factory's environment or, when it has none, the one in the `env` section of the user's Claude Code settings. It SHALL NOT take any other value from those settings, and SHALL NOT fail to start a run when no token is found.

#### Scenario: Token in the environment
- **WHEN** the factory process has `CLAUDE_CODE_OAUTH_TOKEN`
- **THEN** the executor environment contains that value

#### Scenario: Token in user settings
- **GIVEN** the factory process has no token and the user settings have one among other `env` entries
- **WHEN** the executor environment is built
- **THEN** it contains the token and none of the other entries

#### Scenario: No token
- **WHEN** neither source has a token or the settings file cannot be parsed
- **THEN** the executor starts without one

### Requirement: Model token is not exposed
The system SHALL NOT write the token's value to the run record, the event log, the isolation record or any attempt file it generates, and SHALL ask Claude Code to remove credentials from the environment of the commands the executor runs. The documentation SHALL state that this removal is done by Claude Code and was not verified by this project.

#### Scenario: Evidence
- **WHEN** a run with a token ends
- **THEN** no file the factory generated in its run directory contains the token's value, and the isolation record names the variable only

#### Scenario: Commands of the executor
- **WHEN** the executor is started
- **THEN** its environment asks for credentials to be stripped from its subprocesses

### Requirement: Executor cannot run commands
The `claude` executor SHALL be given only tools that read, search and edit files, and SHALL NOT be given a shell, another code-running tool or any MCP server, including one configured by a file in the workspace.

#### Scenario: Tools of the executor
- **WHEN** the executor is started
- **THEN** its available tools are limited to reading, searching, editing and writing files, and no MCP server is loaded

### Requirement: Workspace holds only the component's material
The executor workspace SHALL contain only the component folder, the demo test stand and the files needed to build them, taken from the base commit.

#### Scenario: Change outside the component
- **WHEN** the executor changes a file of the demo stand or the build configuration
- **THEN** the change is not part of the attempt that is checked

#### Scenario: Workspace contents
- **WHEN** the executor of a `button` run starts
- **THEN** the workspace has `src/button/`, `demo/` and the build configuration, and no factory, panel, spec, documentation or evidence files

### Requirement: Checker digest source
The system SHALL record the digest source (`supplied` or `auto`) in the run record and the isolation record. The documentation SHALL state that an `auto` digest identifies the checker version used but does not show that a human reviewed it.

#### Scenario: Supplied digest
- **GIVEN** a run created with a checker digest
- **WHEN** the run is created
- **THEN** its record states the source `supplied`

#### Scenario: Meaning of an automatic digest
- **WHEN** a reader looks up the `auto` digest in the documentation
- **THEN** it states that the digest identifies the checker version used and does not show that a human reviewed it
