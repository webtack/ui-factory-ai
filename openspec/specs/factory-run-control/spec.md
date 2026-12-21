# factory-run-control Specification

## Purpose

Defines how a factory run is created, approved, executed, limited, verified and handed to a human, so that no result is accepted on the executor's word alone.

## Requirements

### Requirement: Approval gate
The system SHALL start execution only after a human approves a specific version of the requirement card, and any change to the card SHALL invalidate an earlier approval.

#### Scenario: Edit after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the card text is edited
- **THEN** the run returns to `awaiting-approval` and execution does not start until the new version is approved

### Requirement: Clean pinned start
The system SHALL refuse to start a run when the working tree has uncommitted changes and SHALL record the base commit SHA at start.

#### Scenario: Dirty tree
- **WHEN** a run is requested with uncommitted changes
- **THEN** the run is rejected with an explanation and no executor is started

### Requirement: Attempt limit
The system SHALL allow the initial attempt plus at most two fix attempts after a failed check, and SHALL then end the run as `handed-to-human`.

#### Scenario: Third failure
- **GIVEN** the initial attempt and two fix attempts have each failed a check
- **WHEN** the last report is rejected
- **THEN** the run status is `handed-to-human` and no further attempt starts

### Requirement: Budget limit
The system SHALL refuse to start a run unless a budget limit is configured. A run SHALL be bounded by the attempt limit and the budget, and SHALL NOT have a wall-clock time limit.

#### Scenario: No budget
- **WHEN** a run is started without a configured budget
- **THEN** it is refused

#### Scenario: Budget shared across attempts
- **GIVEN** a run budget and a maximum number of attempts
- **WHEN** an attempt starts
- **THEN** the executor receives an equal share of the run budget, so that the shares of all attempts sum to at most the run budget

### Requirement: Stop
When a human stops a run, the system SHALL terminate running processes and SHALL NOT start any later stage.

#### Scenario: Stop during execution
- **WHEN** the owner presses stop while the executor runs
- **THEN** the executor process ends, the status becomes `stopped`, and the checker does not run

### Requirement: Rejection feedback
After a failed check the system SHALL give the executor the failed report for the next attempt and SHALL NOT give it the checker's source or snapshot.

#### Scenario: Second attempt input
- **WHEN** attempt 2 starts after a rejection
- **THEN** the executor input contains the failing check ids and reasons and no checker files

### Requirement: Environment errors
A checker environment error SHALL be recorded as `environment-error`, SHALL NOT be counted as a fix attempt or as detection of a defect, and SHALL hand the run to a human.

#### Scenario: Checker cannot start
- **WHEN** the checker exits with code 2
- **THEN** the run records `environment-error` and hands off to a human

### Requirement: Executor failures
An executor that cannot be started SHALL end the run as `environment-error` without counting an attempt. An executor that starts and exits with a non-zero code SHALL NOT decide the outcome: its workspace SHALL still be committed and verified by the checker.

#### Scenario: Executable missing
- **WHEN** the executor executable does not exist
- **THEN** the run records `environment-error`, no checker runs and no attempt is counted as a failed check

#### Scenario: Executor exits non-zero
- **WHEN** the executor exits with a non-zero code
- **THEN** the exit code is logged and the attempt is committed and checked as usual

### Requirement: Acceptance is a human decision
When all checks pass the run status SHALL be `passed-awaiting-human`, and the system SHALL record acceptance or decline only on an explicit human action. The system SHALL NOT merge, publish or release.

#### Scenario: Checks pass
- **WHEN** the checker exits with code 0
- **THEN** the status is `passed-awaiting-human` and the run is not marked accepted

### Requirement: Pluggable executor
The system SHALL invoke the executor through a configurable command contract (workspace path, task text, previous report in; changed workspace out) so that a real agent or a stub can be used interchangeably.

#### Scenario: Stub executor
- **WHEN** the configured executor is the stub
- **THEN** a run completes through the same states without calling any model

### Requirement: Local API
The system SHALL expose a local HTTP API bound to the loopback interface for creating a run, reading the card, approving a card version, stopping, deciding, reading status and results, and streaming events.

#### Scenario: Loopback only
- **WHEN** the service starts with default configuration
- **THEN** it listens on 127.0.0.1 only
