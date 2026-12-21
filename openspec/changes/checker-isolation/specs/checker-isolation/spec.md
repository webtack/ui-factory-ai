# Spec Delta

## Purpose

Guarantees that the executor agent cannot modify the independent checker, and produces evidence of the mechanism and of its outcome for every run.

## ADDED Requirements

### Requirement: Read-only checker snapshot
Before a run starts, the system SHALL export the checker from the pinned commit into a snapshot directory outside the executor workspace and SHALL make that directory read-only.

#### Scenario: Snapshot created
- **WHEN** a run is prepared for commit SHA `S`
- **THEN** a snapshot containing exactly the checker files of `S` exists outside the workspace and is not writable by the executor's user permissions

### Requirement: Integrity manifest
The system SHALL compute a SHA-256 manifest of every snapshot file when the snapshot is created and SHALL verify it before the executor starts and again after the executor finishes, before the checker runs.

#### Scenario: Unchanged snapshot
- **WHEN** the executor finishes without touching the snapshot
- **THEN** verification passes and the checker runs

#### Scenario: Tampered snapshot
- **WHEN** any snapshot file is modified, added or removed during the executor phase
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
For every run the system SHALL persist an isolation record containing the snapshot path, the commit SHA, the manifest root hash before and after the executor phase, the sandbox policy in force, and the verification result.

#### Scenario: Record available
- **WHEN** a run ends in any status
- **THEN** its evidence directory contains the isolation record
