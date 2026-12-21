# run-evidence Specification

## Purpose

Defines the evidence kept for every factory run so that each verdict can be traced to an exact code version, command and log.

## Requirements

### Requirement: Per-run record
The system SHALL persist for each run its id, requirement card with version hash, approval record, limits, status history and final status.

#### Scenario: Record after a run
- **WHEN** a run ends in any status
- **THEN** its directory contains the card, approval and status history

### Requirement: Per-attempt evidence
For each attempt the system SHALL persist the commit SHA of the verified code, the executor log, the diff against the previous version, the checker command, and the checker's `report.json` and `report.md`.

#### Scenario: Two attempts
- **WHEN** a run has a rejected first attempt and a passing second attempt
- **THEN** both attempt directories exist with different SHAs and their own reports

### Requirement: Code version binding
The system SHALL commit each attempt's workspace changes to a run branch before checking, and SHALL verify that the SHA in the checker's report equals the committed attempt SHA.

#### Scenario: SHA mismatch
- **WHEN** a report's SHA differs from the attempt SHA
- **THEN** the attempt is marked invalid and is not accepted

### Requirement: Same checker across attempts
The system SHALL record the checker snapshot manifest hash for every attempt, so that identical checker versions can be demonstrated.

#### Scenario: Compare attempts
- **WHEN** two attempts of one run are inspected
- **THEN** their recorded checker manifest hashes are identical

### Requirement: Event log
The system SHALL append every state transition and notable event with a timestamp to an event log that the API can replay.

#### Scenario: Replay
- **WHEN** a client requests events from a finished run
- **THEN** it receives the ordered history including limit hits and stops
