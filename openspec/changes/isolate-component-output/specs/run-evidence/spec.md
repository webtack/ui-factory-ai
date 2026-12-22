## MODIFIED Requirements

### Requirement: Code version binding
The system SHALL commit each attempt's workspace changes before checking, in a repository that exists only for that run, and SHALL verify that the SHA in the checker's report equals the committed attempt SHA.

#### Scenario: SHA mismatch
- **WHEN** a report's SHA differs from the attempt SHA
- **THEN** the attempt is marked invalid and is not accepted

## ADDED Requirements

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
