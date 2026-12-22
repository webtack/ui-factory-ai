# Spec Delta

## MODIFIED Requirements

### Requirement: Approval gate
The system SHALL start execution only after a human approves a specific version of the requirement card, and any change to the card SHALL invalidate an earlier approval.

#### Scenario: Edit after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the card's instruction is changed
- **THEN** the run returns to `awaiting-approval` and execution does not start until the new version is approved

### Requirement: Task text lists the checks
The task text given to the executor SHALL state the component, the instruction of the approved card when there is one, and the id and title of every check the checker will run for that component, taken from the checker the run is pinned to. It SHALL state that the listed checks apply whatever the instruction says.

#### Scenario: Task lists checks
- **WHEN** the task text is produced for a `button` run
- **THEN** it names `build`, the button's own checks and the shared checks, each with its id and title

#### Scenario: Task states the instruction
- **GIVEN** an approved card with the instruction "Label it Pay and make it red"
- **WHEN** the task text is produced
- **THEN** it contains that instruction unchanged

#### Scenario: Same checks as the checker runs
- **WHEN** the checker runs for that attempt
- **THEN** the check ids it reports are exactly the ids listed in the task text

### Requirement: Cards stored before this change stay readable
A stored run whose card has fields that no longer exist (title, requirements, notes, params) SHALL be read without error, those fields SHALL be ignored, and its recorded card hash and approval SHALL be kept as they are.

#### Scenario: Old run opened
- **GIVEN** a stored run whose card has `params`
- **WHEN** the run is read through the API
- **THEN** it is returned without them and with the recorded hash and approval unchanged

## ADDED Requirements

### Requirement: Local control API
The system SHALL expose a local HTTP API bound to the loopback interface for creating a run from a component and an optional instruction, reading the card, approving a card version, stopping, deciding, reading status and results, and streaming events.

#### Scenario: Loopback only
- **WHEN** the service starts with default configuration
- **THEN** it listens on 127.0.0.1 only

#### Scenario: Create from component and instruction
- **WHEN** a client creates a run with a component and, optionally, an instruction
- **THEN** a run in `draft` exists whose card is that component with that instruction

#### Scenario: Params rejected
- **WHEN** a client sends `params`
- **THEN** the request is rejected with a message naming `params` and no run is created

### Requirement: Executor command contract
The system SHALL invoke the executor through a configurable command contract (workspace path, task text, previous report in; changed workspace out) so that a real agent or a stub can be used interchangeably. The instruction of the approved card SHALL reach the executor as part of the task text.

#### Scenario: Stub executor
- **WHEN** the configured executor is the stub
- **THEN** a run completes through the same states without calling any model

#### Scenario: Stub does not follow the instruction
- **WHEN** a run with the default stub starts for a card with an instruction
- **THEN** the workspace is left unchanged and the checker verifies the base commit

### Requirement: Card is a component and an instruction
A requirement card SHALL consist of the component id and an optional free-text instruction of at most 2000 characters, and SHALL NOT carry other fields. A blank instruction SHALL be treated as absent. The system SHALL create the card without any language model. A card with another field or a longer instruction SHALL be rejected, naming the field.

#### Scenario: Card from an order
- **WHEN** a run is created for `button` with the instruction "Label it Pay"
- **THEN** its card is `button` with exactly that instruction

#### Scenario: Blank instruction
- **WHEN** a run is created with an instruction of spaces only
- **THEN** its card has no instruction

#### Scenario: Too long
- **WHEN** a card with an instruction of 2001 characters is submitted
- **THEN** it is rejected with a message naming `instruction` and no run is created

#### Scenario: Unknown field rejected
- **WHEN** a card with `requirements` or `params` is sent to the API or the CLI
- **THEN** it is rejected with a message naming the field and no run is created

### Requirement: Checker does not receive the instruction
The system SHALL NOT pass the instruction to the checker, and the instruction SHALL NOT change which checks run or how the verdict is decided.

#### Scenario: Instruction contradicts a check
- **GIVEN** an instruction that asks to remove the focus indicator, and an executor that follows it
- **WHEN** the checker runs
- **THEN** `focus-visible` fails as for any other run

### Requirement: Start requires the approved card
The system SHALL refuse to start a run whose card no longer matches its approved version hash.

#### Scenario: Approved before this change
- **GIVEN** a stored approved run whose card had `params`
- **WHEN** it is started
- **THEN** it does not start and the reason says to create and approve a new run

## REMOVED Requirements

### Requirement: Local API
**Reason**: A run is created from a component and an instruction.
**Migration**: See "Local control API".

### Requirement: Pluggable executor
**Reason**: The contract no longer carries resolved params.
**Migration**: See "Executor command contract".

### Requirement: Stub applies ordered params
**Reason**: There are no params to apply, and a stub without a model cannot follow free text.
**Migration**: Use `--executor claude` to act on an instruction.

### Requirement: Card carries component params
**Reason**: Components no longer have parameters.
**Migration**: Use the card's instruction.

### Requirement: Params reach the executor and the checker from the approved card
**Reason**: Components no longer have parameters.
**Migration**: The instruction reaches the executor in the task text; the checker takes only the component id.

### Requirement: Card is a component and its params
**Reason**: Replaced by "Card is a component and an instruction".
**Migration**: Send `instruction` instead of `params`.
