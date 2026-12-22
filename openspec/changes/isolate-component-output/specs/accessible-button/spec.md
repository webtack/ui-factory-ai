## ADDED Requirements

### Requirement: The component carries its label
The button SHALL show its own label when the caller gives it no content.

#### Scenario: Rendered without content
- **WHEN** the base button is rendered without content
- **THEN** its accessible name is "Зберегти"

## MODIFIED Requirements

### Requirement: Demo page elements
The demo page SHALL be served at its root route and SHALL expose these elements: the enabled button with `data-testid="save-button"`, its counter with `data-testid="save-counter"` starting at 0, the disabled button with `data-testid="save-button-disabled"`, and its counter with `data-testid="disabled-counter"` starting at 0. The page SHALL NOT take order values as a build input and SHALL NOT set the buttons' label or look.

#### Scenario: Initial demo state
- **WHEN** the demo page of the base component is loaded
- **THEN** both counters show 0 and the enabled button is labelled "Зберегти" with a navy background and white text

#### Scenario: Instruction changes the look
- **GIVEN** an executor changed the label and colours as instructed
- **WHEN** the demo page is loaded
- **THEN** both buttons show the new label and colours, the four elements are still present with the same test ids and both counters show 0
