# Spec Delta

## ADDED Requirements

### Requirement: Instruction needs a capable executor
While the configured executor cannot follow an instruction, the system SHALL refuse to create, edit or start a run whose card has one, and SHALL say how to start the factory with an executor that can. A run without an instruction SHALL NOT be affected.

#### Scenario: Order refused
- **WHEN** a run with the instruction "Label it Pay" is requested while the executor is the stub
- **THEN** it is rejected with a message naming the executor and `--executor claude`, and no run is created

#### Scenario: Edit refused
- **WHEN** an instruction is added to the card of a run while the executor is the stub
- **THEN** the edit is rejected and the card and its approval are unchanged

#### Scenario: Start refused
- **GIVEN** an approved run with an instruction, created while another executor was configured
- **WHEN** it is started while the executor is the stub
- **THEN** it does not start and the reason is recorded

#### Scenario: No instruction
- **WHEN** a run without an instruction is created and started with the stub
- **THEN** it runs as before

### Requirement: An unchanged component does not satisfy an instruction
When the card has an instruction and after the executor the workspace has no change against the base commit outside `checker/`, the system SHALL NOT run the checker or start another attempt, and SHALL end the run as `handed-to-human` with a reason that states that nothing was changed and the executor's exit code.

#### Scenario: Executor failed to do anything
- **GIVEN** an approved card with an instruction
- **WHEN** the executor exits with code 1 and changes no file
- **THEN** the status is `handed-to-human`, no check is reported as passed and the reason names exit code 1

#### Scenario: Executor exits successfully without changes
- **GIVEN** an approved card with an instruction
- **WHEN** the executor exits with code 0 and changes no file
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: No instruction
- **GIVEN** a card without an instruction
- **WHEN** the executor changes no file
- **THEN** the checker verifies the base commit as before

### Requirement: Active executor is reported
The local API SHALL report the name of the configured executor and whether it can follow an instruction.

#### Scenario: Default configuration
- **WHEN** a client asks for the executor of a service started with default configuration
- **THEN** it is told `stub` and that it cannot follow an instruction

## MODIFIED Requirements

### Requirement: Executor command contract
The system SHALL invoke the executor through a configurable command contract (workspace path, task text, previous report in; changed workspace out) so that a real agent or a stub can be used interchangeably. The instruction of the approved card SHALL reach the executor as part of the task text.

#### Scenario: Stub executor
- **WHEN** the configured executor is the stub
- **THEN** a run completes through the same states without calling any model

#### Scenario: Stub does not follow the instruction
- **WHEN** a run with the default stub is requested for a card with an instruction
- **THEN** it is refused and no executor is started

### Requirement: Executor failures
An executor that cannot be started SHALL end the run as `environment-error` without counting an attempt. An executor that starts and exits with a non-zero code SHALL NOT decide the outcome: its workspace SHALL still be committed and, unless the card has an instruction and nothing was changed, verified by the checker.

#### Scenario: Executable missing
- **WHEN** the executor executable does not exist
- **THEN** the run records `environment-error`, no checker runs and no attempt is counted as a failed check

#### Scenario: Executor exits non-zero
- **WHEN** the executor exits with a non-zero code after changing the component
- **THEN** the exit code is logged and the attempt is committed and checked as usual
