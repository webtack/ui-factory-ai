# factory-run-control Specification

## Purpose

Defines how a factory run is created, approved, executed, limited, verified and handed to a human, so that no result is accepted on the executor's word alone.

## Requirements

### Requirement: Approval gate
The system SHALL start execution only after a human approves a specific version of the requirement card, and any change to the card SHALL invalidate an earlier approval.

#### Scenario: Edit after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the card's params are changed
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
The system SHALL invoke the executor through a configurable command contract (workspace path, task text, resolved card params, previous report in; changed workspace out) so that a real agent or a stub can be used interchangeably. The resolved params SHALL be derived by the controller from the approved card and the component declaration, with the declared default for each omitted parameter.

#### Scenario: Stub executor
- **WHEN** the configured executor is the stub
- **THEN** a run completes through the same states without calling any model

#### Scenario: Stub receives resolved params
- **WHEN** an attempt starts for a card with `params: { background: "red" }`
- **THEN** the executor input carries the effective params with the concrete values of that colour and the defaults for the other parameters

### Requirement: Stub applies ordered params
The default stub executor SHALL write the resolved card params into the executor workspace, in the file the demo page reads its parameters from, so that a run without a model renders what the card orders. A stub with a script SHALL run that script after the params were applied. The checker SHALL still verify the rendered result independently; the stub applying the params SHALL NOT change any check or its verdict rules.

#### Scenario: Ordered params are rendered
- **WHEN** a run with the default stub starts for a card ordering text "Pay", background red, text colour yellow and size small
- **THEN** the `param-text`, `param-background`, `param-color` and `param-size` checks pass on the first attempt

#### Scenario: Card without params
- **WHEN** a run with the default stub starts for a card without `params`
- **THEN** the workspace is left unchanged and the parameter checks verify the defaults

#### Scenario: Stub that ignores params still fails
- **WHEN** a scripted stub restores the default look after the params were applied
- **THEN** the parameter checks fail with the ordered and rendered values, as for any executor that ignores the order

### Requirement: Local API
The system SHALL expose a local HTTP API bound to the loopback interface for creating a run from a component and its params, reading the card, approving a card version, stopping, deciding, reading status and results, and streaming events.

#### Scenario: Loopback only
- **WHEN** the service starts with default configuration
- **THEN** it listens on 127.0.0.1 only

#### Scenario: Create from component and params
- **WHEN** a client creates a run with a component and, optionally, params
- **THEN** a run in `draft` exists whose card is that component with those params, and no request text is required

### Requirement: Card carries component params
A requirement card MAY carry `params`, the values chosen for the parameters its component declares. The params SHALL be part of the card version, so that a human approves them together with the rest of the card and any change to them voids an earlier approval.

#### Scenario: Edit params after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the owner changes the background colour in `params`
- **THEN** the run returns to `awaiting-approval` and execution does not start until the new version is approved

### Requirement: Params reach the executor and the checker from the approved card
The task text given to the executor SHALL state the effective params (the approved params with the defaults for any omitted parameter), with each palette colour and each size given as its concrete value as well as its name. The controller SHALL pass the approved params to the checker as an argument, as it does the component id; the checker SHALL NOT read the card, and the executor SHALL NOT be able to change what is passed to the checker.

#### Scenario: Task states params
- **GIVEN** an approved card with text "Pay", background `navy`, colour `white` and size `xl`
- **WHEN** the task text is produced
- **THEN** it states the text "Pay", both colours by name and value, and the size `xl` with its font size

#### Scenario: Checker receives the approved params
- **WHEN** the checker is started for a run whose approved card has params
- **THEN** it receives exactly those params and the executor workspace has no influence on them

#### Scenario: Card without params
- **WHEN** the checker is started for a run whose approved card has no params
- **THEN** it receives no params and applies the defaults it declares itself

#### Scenario: Task states defaults
- **GIVEN** an approved card without params
- **WHEN** the task text is produced
- **THEN** it states the default text, colours and size by name and value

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
