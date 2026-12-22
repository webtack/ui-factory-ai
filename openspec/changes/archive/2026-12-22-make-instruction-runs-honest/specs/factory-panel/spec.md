# Spec Delta

## ADDED Requirements

### Requirement: Active executor is visible
The panel SHALL show the active executor on the order and on the requirement card. When that executor cannot follow an instruction, the panel SHALL say so with how to change it, SHALL NOT let the user enter a new instruction, and SHALL NOT offer to run a card that already has one.

#### Scenario: Order with the stub
- **WHEN** the Order screen is opened while the executor is the stub
- **THEN** it names `stub`, the instruction field is disabled and a run without an instruction can be created

#### Scenario: Stored card with an instruction
- **WHEN** a card with an instruction is opened while the executor is the stub
- **THEN** "Approve and run" is disabled, the reason is shown and the instruction can be removed

#### Scenario: Executor cannot be read
- **WHEN** the panel cannot read the active executor
- **THEN** it shows an error and does not allow creating or running a card

### Requirement: Nothing-changed handoff is explained
When a run was handed to a human because the executor changed nothing, the panel SHALL state that, with the recorded reason, SHALL NOT state that the attempt limit was reached, and SHALL NOT offer "Accept".

#### Scenario: Result of an idle executor
- **WHEN** such a run is opened
- **THEN** the panel states that the executor changed nothing and that no check was run
