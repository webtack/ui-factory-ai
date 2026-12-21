## MODIFIED Requirements

### Requirement: Pluggable executor
The system SHALL invoke the executor through a configurable command contract (workspace path, task text, resolved card params, previous report in; changed workspace out) so that a real agent or a stub can be used interchangeably. The resolved params SHALL be derived by the controller from the approved card and the component declaration, with the declared default for each omitted parameter.

#### Scenario: Stub executor
- **WHEN** the configured executor is the stub
- **THEN** a run completes through the same states without calling any model

#### Scenario: Stub receives resolved params
- **WHEN** an attempt starts for a card with `params: { background: "red" }`
- **THEN** the executor input carries the effective params with the concrete values of that colour and the defaults for the other parameters

## ADDED Requirements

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
