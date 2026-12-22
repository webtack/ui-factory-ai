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
The system SHALL commit each attempt's workspace changes before checking, in a repository that exists only for that run, and SHALL verify that the SHA in the checker's report equals the committed attempt SHA.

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

### Requirement: A run leaves the project repository unchanged
A run SHALL NOT create a branch, commit, ref or worktree in the project repository.

#### Scenario: After a run
- **WHEN** a run ends in any status
- **THEN** the project's branches, refs and worktrees are the same as before it

### Requirement: Component is the result of a run
When the checks pass, the system SHALL store every file of the component folder, as committed in the verified attempt, in `component/` of the run directory. A run that did not pass SHALL NOT have `component/`.

#### Scenario: Passed run
- **WHEN** the checks of a `button` run pass
- **THEN** `component/` holds all files of the button's folder, changed or not, and nothing from outside it

#### Scenario: Rejected run
- **WHEN** a run ends without passing the checks
- **THEN** its directory has no `component/`

### Requirement: Executor usage is recorded
For each attempt that ran an executor the system SHALL record the estimated cost and token counts the executor reported, or that they are unknown, or that no model was called. It SHALL NOT record zero in place of an unknown value.

#### Scenario: Reported
- **WHEN** the executor ends with a usage report
- **THEN** the run record holds that attempt's cost and token counts

#### Scenario: Failed attempt counted
- **WHEN** an attempt is rejected by the checker
- **THEN** its usage stays in the run record

#### Scenario: No report
- **WHEN** the executor is stopped or ends without a usage report
- **THEN** the attempt's usage is recorded as unknown

#### Scenario: Stub
- **WHEN** the attempt used the stub
- **THEN** the usage states that no model was called

### Requirement: Requested edits are recorded
For each edit or write step of an executor that reports its actions, the system SHALL record in the attempt's evidence the path and the content the executor asked to change, apart from the event log. It SHALL NOT record content for a path outside the workspace, and SHALL mark content it had to cut.

#### Scenario: Edit
- **WHEN** the executor edits a file of the workspace
- **THEN** the record holds the replaced and the new text of that step

#### Scenario: Read
- **WHEN** the executor reads or searches
- **THEN** no file content is recorded

### Requirement: Code behind a step is readable
The system SHALL provide, read-only, the source of each check and of the executor adapter as committed at the run's base commit. The source of a check SHALL be the file that holds only that check. A request SHALL NOT be able to name a file path.

#### Scenario: Check source
- **WHEN** the source of `focus-reachable` is requested
- **THEN** the file that defines only that check is returned

#### Scenario: Checker changed later
- **WHEN** the checker was changed after the run
- **THEN** the returned code is still the code the run used

#### Scenario: Not available
- **WHEN** the base commit cannot be read
- **THEN** the request fails and no other version is returned

### Requirement: The remark before an edit is recorded
With each requested edit the system SHALL record the last message the executor wrote before it in the same attempt, when there is one. It SHALL keep the remark apart from the event log and SHALL mark a remark it had to cut.

#### Scenario: Remark before several edits
- **WHEN** the executor writes a message and then makes two edits
- **THEN** both records hold that message

#### Scenario: No message
- **WHEN** the executor edits a file without having written a message, or wrote only blank text
- **THEN** the record holds no remark

#### Scenario: Next attempt
- **WHEN** a fix attempt starts
- **THEN** no remark of an earlier attempt is recorded with its edits

### Requirement: Whole changed files are recorded
For each committed attempt the system SHALL record, apart from the attempt's diff, a diff against the same previous version that holds every line of each changed text file. It SHALL be readable the same way as the other evidence of the attempt. A binary file SHALL be named without its content.

#### Scenario: One line changed
- **WHEN** an attempt changes one line of a file of 100 lines
- **THEN** the record holds all lines of that file, with the old line removed and the new one added

#### Scenario: Fix attempt
- **WHEN** attempt 2 is committed
- **THEN** its record compares the files with attempt 1

#### Scenario: Discarded change
- **WHEN** the executor changed a file outside the component folder
- **THEN** the record does not hold that file
