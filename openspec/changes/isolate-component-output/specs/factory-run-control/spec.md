## ADDED Requirements

### Requirement: The component is described
The task text SHALL ask the executor to write `README.md` in the component folder, describing the component, its usage with an example and its states. The README SHALL NOT be a check and SHALL NOT change the verdict.

#### Scenario: Task asks for a README
- **WHEN** the task text is produced for a `button` run
- **THEN** it asks for `src/button/README.md`

#### Scenario: No README
- **WHEN** the executor writes no README and all checks pass
- **THEN** the status is `passed-awaiting-human`

## MODIFIED Requirements

### Requirement: An unchanged component does not satisfy an instruction
When the card has an instruction and after the executor the component folder has no change against the base commit other than its `README.md`, the system SHALL NOT run the checker or start another attempt, and SHALL end the run as `handed-to-human` with a reason that states that nothing was changed and the executor's exit code.

#### Scenario: Executor failed to do anything
- **GIVEN** an approved card with an instruction
- **WHEN** the executor exits with code 1 and changes no file
- **THEN** the status is `handed-to-human`, no check is reported as passed and the reason names exit code 1

#### Scenario: Executor exits successfully without changes
- **GIVEN** an approved card with an instruction
- **WHEN** the executor exits with code 0 and changes no file
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: Only a README
- **GIVEN** an approved card with an instruction
- **WHEN** the executor writes only the component's `README.md`
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: Only the stand changed
- **GIVEN** an approved card with an instruction
- **WHEN** the executor changes files only outside the component folder
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: No instruction
- **GIVEN** a card without an instruction
- **WHEN** the executor changes no file
- **THEN** the checker verifies the base commit as before
