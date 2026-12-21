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
The system SHALL take the manifest root hash of the checker as a separate input that a human approved, SHALL refuse to start a run when the computed root hash differs from it, and SHALL NOT refresh the approved digest during a run.

#### Scenario: Digest mismatch
- **GIVEN** an approved digest `D`
- **WHEN** the computed manifest root hash is not `D`
- **THEN** the run does not start and the isolation record states the mismatch

### Requirement: Stated limits of the isolation
The documentation and the isolation record SHALL state that separation between the executor and the checker under the same operating-system user is detection and not a sandbox, and SHALL list what the manifest does not cover (browser binaries, the Node runtime, the operating system).

#### Scenario: Limits are visible
- **WHEN** a reader opens `docs/isolation.md` or the isolation record
- **THEN** both name the limits above
