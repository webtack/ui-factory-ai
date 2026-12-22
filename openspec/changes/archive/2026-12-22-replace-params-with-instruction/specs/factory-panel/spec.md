# Spec Delta

## MODIFIED Requirements

### Requirement: Card lists the checks
The panel SHALL show every check the checker will run for the chosen component, each with its id and title as reported by the controller, read-only, on the requirement card (the second step) above "Approve and run", and SHALL NOT show it on the Order screen. It SHALL NOT offer a way to add, remove or reword a check.

#### Scenario: Checks shown
- **WHEN** the card of a `button` run is shown
- **THEN** the panel lists `build`, the button's own checks and the shared checks, each with its title, and none of them is editable

#### Scenario: Not on the order
- **WHEN** the user chooses a component on the Order screen
- **THEN** no check list is shown

#### Scenario: Checks cannot be read
- **WHEN** the controller cannot report the checks of the card's component
- **THEN** the panel shows an error and does not allow approving the card

## ADDED Requirements

### Requirement: Order with an instruction
The panel SHALL let the user choose a component from a dropdown of the supported components (preselected when there is one) and enter an optional free-text instruction, without a checker digest, a stack or parameter controls. It SHALL show the card (component and instruction), allow changing the instruction, show the checker digest and its source read-only once the run exists, and offer "Approve and run" for the shown card version.

#### Scenario: Approve a card
- **WHEN** the user presses "Approve and run" on card version V
- **THEN** the panel sends approval for version V and moves to the run screen

#### Scenario: Edit invalidates approval
- **WHEN** the user changes the instruction of an approved card before the run starts
- **THEN** the panel shows the card as not approved and disables running until it is approved again

#### Scenario: No digest to enter
- **WHEN** the user opens the Order screen
- **THEN** the panel has no checker digest input and a run can be created with a component only

#### Scenario: One free-text field
- **WHEN** the user opens the Order screen
- **THEN** the panel offers exactly one text field, for the instruction, and no text, colour or size control, stack choice or check list

#### Scenario: Digest shown
- **WHEN** a run has been created from the Order screen
- **THEN** the panel shows the checker digest and states that its source is automatic

#### Scenario: Only supported components are offered
- **WHEN** the controller reports `button` as the only supported component
- **THEN** the dropdown contains only "Button" and it is selected

#### Scenario: Components cannot be loaded
- **WHEN** the supported components cannot be read from the controller
- **THEN** the panel shows an error and does not allow creating a run

### Requirement: Instruction is verified by a human
When the card has an instruction, the panel SHALL state on the card and on the result screen that no automated check verifies it and that the person verifies it before accepting. The result screen SHALL show the instruction text next to the decision and SHALL NOT present it as a passed check.

#### Scenario: Green run with an instruction
- **WHEN** a run with an instruction ends with `passed-awaiting-human`
- **THEN** the result screen shows the instruction, states that it was not checked automatically, and offers "Accept" and "Decline"

#### Scenario: Not counted as a check
- **WHEN** the checks table is shown for that run
- **THEN** it has no row for the instruction and the passed count does not include it

#### Scenario: No instruction
- **WHEN** the card has no instruction
- **THEN** neither screen mentions verifying one

## REMOVED Requirements

### Requirement: Order screen
**Reason**: The order now has one free-text field.
**Migration**: See "Order with an instruction".

### Requirement: Component parameters on the order
**Reason**: Components no longer have parameters.
**Migration**: Describe the wanted text, colours or size in the instruction.

### Requirement: Low-contrast warning
**Reason**: There are no colour pickers to warn about.
**Migration**: The person verifies the colours on the result screen.
