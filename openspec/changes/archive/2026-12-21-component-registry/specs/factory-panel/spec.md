## MODIFIED Requirements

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
- **THEN** the dropdown contains only "Save button" and it is selected

#### Scenario: Components cannot be loaded
- **WHEN** the supported components cannot be read from the controller
- **THEN** the panel shows an error and does not allow creating a run
