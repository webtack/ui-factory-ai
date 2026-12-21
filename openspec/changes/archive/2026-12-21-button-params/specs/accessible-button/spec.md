## MODIFIED Requirements

### Requirement: Demo page contract
The demo page SHALL be served at its root route and SHALL expose these elements: the enabled button with `data-testid="save-button"`, its counter with `data-testid="save-counter"` starting at 0, the disabled button with `data-testid="save-button-disabled"`, and its counter with `data-testid="disabled-counter"` starting at 0. Both buttons SHALL show the effective params: the ordered ones, and for any omitted parameter its default (text "Зберегти", navy background, white text, size `normal`).

#### Scenario: Initial demo state
- **WHEN** the demo page is loaded for a button ordered without params
- **THEN** both counters show 0 and the enabled button is labelled "Зберегти" with a navy background, white text and the `normal` font size

#### Scenario: Demo with params
- **GIVEN** a button ordered with text "Pay", a navy background, a white text colour and size `xl`
- **WHEN** the demo page is loaded
- **THEN** the enabled button is labelled "Pay" and is rendered with a navy background, white text and the `xl` font size, and both counters show 0
