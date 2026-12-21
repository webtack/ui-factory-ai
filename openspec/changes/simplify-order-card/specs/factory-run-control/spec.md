# Spec Delta

## MODIFIED Requirements

### Requirement: Approval gate
The system SHALL start execution only after a human approves a specific version of the requirement card, and any change to the card SHALL invalidate an earlier approval.

#### Scenario: Edit after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the card's params are changed
- **THEN** the run returns to `awaiting-approval` and execution does not start until the new version is approved

### Requirement: Local API
The system SHALL expose a local HTTP API bound to the loopback interface for creating a run from a component and its params, reading the card, approving a card version, stopping, deciding, reading status and results, and streaming events.

#### Scenario: Loopback only
- **WHEN** the service starts with default configuration
- **THEN** it listens on 127.0.0.1 only

#### Scenario: Create from component and params
- **WHEN** a client creates a run with a component and, optionally, params
- **THEN** a run in `draft` exists whose card is that component with those params, and no request text is required

## ADDED Requirements

### Requirement: Card is a component and its params
A requirement card SHALL consist of the component id and its params, and SHALL NOT carry a title, free-text requirements or notes. The system SHALL create the card from the component and params it is given, without any language model, and SHALL show the card by the component's label. A card that is sent with free-text fields SHALL be rejected, naming the field.

#### Scenario: Card from an order
- **WHEN** a run is created for `button` with text "Pay"
- **THEN** its card is `button` with the params given and the defaults for the rest, with no generated text

#### Scenario: Free text rejected
- **WHEN** a card with `requirements` is sent to the API or the CLI
- **THEN** it is rejected with a message naming `requirements` and no run is created

#### Scenario: No planner needed
- **GIVEN** the controller is configured without any language model
- **WHEN** a run is created
- **THEN** creation succeeds

### Requirement: Task text lists the checks
The task text given to the executor SHALL state the component, the effective params, and the id and title of every check the checker will run for that component, taken from the checker the run is pinned to. It SHALL NOT contain free-text requirements.

#### Scenario: Task lists checks
- **WHEN** the task text is produced for a `button` run
- **THEN** it names `build`, the button's own checks and the shared checks, each with its id and title

#### Scenario: Same checks as the checker runs
- **WHEN** the checker runs for that attempt
- **THEN** the check ids it reports are exactly the ids listed in the task text

### Requirement: Cards stored before this change stay readable
A stored run whose card still has a title, requirements or notes SHALL be read without error, its extra fields SHALL be ignored when the task text is produced, and its recorded card hash and approval SHALL be kept as they are.

#### Scenario: Old run opened
- **GIVEN** a stored run whose card has `requirements`
- **WHEN** the run is read through the API
- **THEN** it is returned with its component and params and the recorded hash and approval unchanged
