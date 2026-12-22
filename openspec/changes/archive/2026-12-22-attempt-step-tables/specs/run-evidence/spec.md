# Spec Delta

## ADDED Requirements

### Requirement: Requested edits are recorded
For each edit or write step of an executor that reports its actions, the system SHALL record in the attempt's evidence the path and the content the executor asked to change, apart from the event log. It SHALL NOT record content for a path outside the workspace, and SHALL mark content it had to cut.

#### Scenario: Edit
- **WHEN** the executor edits a file of the workspace
- **THEN** the record holds the replaced and the new text of that step

#### Scenario: Read
- **WHEN** the executor reads or searches
- **THEN** no file content is recorded

### Requirement: Code behind a step is readable
The system SHALL provide, read-only, the source of each check and of the executor adapter as committed at the run's base commit, with the line range of the check when it can be located. A request SHALL NOT be able to name a file path.

#### Scenario: Check source
- **WHEN** the source of `focus-reachable` is requested
- **THEN** the file that defines it is returned with the lines of that check

#### Scenario: Checker changed later
- **WHEN** the checker was changed after the run
- **THEN** the returned code is still the code the run used

#### Scenario: Not available
- **WHEN** the base commit cannot be read
- **THEN** the request fails and no other version is returned
