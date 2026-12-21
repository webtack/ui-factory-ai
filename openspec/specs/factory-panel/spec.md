# factory-panel Specification

## Purpose

Defines the web panel through which a person orders a component, supervises a factory run and records the acceptance decision, with statuses that never overstate what was verified.

## Requirements

### Requirement: Order screen
The panel SHALL let the user enter a request and choose a component and a stack, without entering a checker digest. The component SHALL be chosen from a dropdown that lists only the components the controller reports as supported, preselected when there is one. The panel SHALL show the generated requirement card with its behaviour, constraints and acceptance criteria, allow editing it, show the run's checker digest and its source read-only once the run exists, and offer an "Approve and run" action for the shown card version.

#### Scenario: Approve a card
- **WHEN** the user presses "Approve and run" on card version V
- **THEN** the panel sends approval for version V and moves to the run screen

#### Scenario: Edit invalidates approval
- **WHEN** the user edits an approved card before the run starts
- **THEN** the panel shows the card as not approved and disables running until it is approved again

#### Scenario: No digest to enter
- **WHEN** the user opens the Order screen
- **THEN** the panel has no checker digest input and the order can be submitted with a request, a component and a stack only

#### Scenario: Digest shown
- **WHEN** a run has been created from the Order screen
- **THEN** the panel shows the checker digest and states that its source is automatic

#### Scenario: Only supported components are offered
- **WHEN** the controller reports `button` as the only supported component
- **THEN** the dropdown contains only "Button" and it is selected

#### Scenario: Components cannot be loaded
- **WHEN** the supported components cannot be read from the controller
- **THEN** the panel shows an error and does not allow creating a run

### Requirement: Run screen
The panel SHALL show the current stage, the attempt number with the configured limit, a live preview of the component under test, the check results as readable events, and a stop button.

#### Scenario: Progress events
- **WHEN** the controller emits "build passed" and "focus-reachable failed"
- **THEN** the panel lists both events in order without showing the agent's full conversation

### Requirement: Stop control
The stop button SHALL be available while a run is active and SHALL show that the run is stopping until the controller confirms.

#### Scenario: Stop pressed
- **WHEN** the user presses stop
- **THEN** the panel shows "stopping" and then "stopped" once the controller reports it

### Requirement: Result screen
The panel SHALL show the verdict, a table of checks with the status `passed`, `failed` or `not-run`, the verified commit SHA, the diff, and a link to the evidence.

#### Scenario: Not-run is not passed
- **WHEN** the visual reference check has status `not-run`
- **THEN** the panel shows it as "not run" and does not count it as passed

### Requirement: Honest final status
When all checks pass the panel SHALL show "Checks passed, awaiting human acceptance" and SHALL NOT show "published" or "accepted" until the user records that decision.

#### Scenario: Green run
- **WHEN** the run ends with `passed-awaiting-human`
- **THEN** the panel offers "Accept" and "Decline" and shows neither as already chosen

### Requirement: Handoff states
The panel SHALL show a distinct message for `handed-to-human`, `environment-error`, `isolation-violation` and `stopped`, naming the reason.

#### Scenario: Environment error
- **WHEN** the run ends with `environment-error`
- **THEN** the panel states the checker could not run and that this is not a detected defect

### Requirement: Component parameters on the order
When the chosen component declares parameters, the panel SHALL let the user set them: for `button` a text, a background colour, a text colour and a size, the colours chosen from the palette the controller reports. The controls SHALL be pre-filled with the component's defaults. The chosen params SHALL be part of the card shown for approval.

#### Scenario: Parameters are offered
- **WHEN** `button` is chosen
- **THEN** the panel shows a text field, two colour pickers offering exactly the palette the controller reported, and a size choice offering `small`, `normal` and `xl`

#### Scenario: Params are part of the card
- **WHEN** the user sets text "Pay", a navy background, white text and size `xl` and drafts the card
- **THEN** the card shown for approval contains those params

### Requirement: Low-contrast warning
When the chosen background and text colours have a contrast ratio below 4.5:1, the panel SHALL show a warning next to the pickers, SHALL NOT prevent creating or approving the run, and SHALL state that the checker decides whether the pair is acceptable.

#### Scenario: Yellow on white
- **WHEN** the user picks a yellow background and white text
- **THEN** the panel shows a low-contrast warning and the order can still be submitted

#### Scenario: Readable pair
- **WHEN** the user picks a dark background and white text
- **THEN** no warning is shown
