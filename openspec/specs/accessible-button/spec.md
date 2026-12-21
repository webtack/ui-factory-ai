# accessible-button Specification

## Purpose

Defines the observable behaviour of the factory's first component, an accessible button, and the demo page contract that independent verification relies on.

## Requirements

### Requirement: Native button semantics and accessible name
The button SHALL be exposed to assistive technology as a button and SHALL have the accessible name given by its label.

#### Scenario: Role and name
- **WHEN** the demo page renders the save button with the label "Зберегти"
- **THEN** the accessibility tree contains an element with role `button` and name "Зберегти"

### Requirement: Keyboard focus
The enabled button SHALL receive focus through the `Tab` key.

#### Scenario: Tab reaches the button
- **GIVEN** the demo page is loaded and nothing is focused
- **WHEN** the user presses `Tab` until the save button position is reached
- **THEN** the save button is the active element

### Requirement: Visible focus indicator
The button SHALL show a visible indicator when focused by keyboard.

#### Scenario: Focus indicator present
- **WHEN** the button receives focus through `Tab`
- **THEN** its computed outline (or equivalent focus style) is visibly different from its unfocused style

### Requirement: Keyboard activation
The button SHALL be activated by `Enter` and by `Space`, and each activation SHALL call the click handler exactly once.

#### Scenario: Enter activates once
- **GIVEN** the button is focused and the counter shows 0
- **WHEN** the user presses `Enter`
- **THEN** the counter shows 1

#### Scenario: Space activates once
- **GIVEN** the button is focused and the counter shows 1
- **WHEN** the user presses `Space`
- **THEN** the counter shows 2

### Requirement: Disabled state
A disabled button SHALL use the native `disabled` attribute, SHALL be skipped by `Tab` navigation, and SHALL NOT call the click handler.

#### Scenario: Click on disabled button
- **GIVEN** the disabled button and its counter showing 0
- **WHEN** the user clicks the disabled button with the mouse
- **THEN** the counter still shows 0

#### Scenario: Tab skips disabled button
- **WHEN** the user tabs through the page
- **THEN** the disabled button never becomes the active element

### Requirement: No unexpected form submission
The button SHALL default to `type="button"` so that it does not submit a surrounding form unless the caller opts in.

#### Scenario: Button inside a form
- **GIVEN** the button is rendered inside a `<form>` without an explicit type
- **WHEN** the button is activated
- **THEN** the form is not submitted

### Requirement: Demo page contract
The demo page SHALL be served at its root route and SHALL expose these elements: the enabled button with `data-testid="save-button"`, its counter with `data-testid="save-counter"` starting at 0, the disabled button with `data-testid="save-button-disabled"`, and its counter with `data-testid="disabled-counter"` starting at 0. Both buttons SHALL show the effective params: the ordered ones, and for any omitted parameter its default (text "Зберегти", navy background, white text, size `normal`).

#### Scenario: Initial demo state
- **WHEN** the demo page is loaded for a button ordered without params
- **THEN** both counters show 0 and the enabled button is labelled "Зберегти" with a navy background, white text and the `normal` font size

#### Scenario: Demo with params
- **GIVEN** a button ordered with text "Pay", a navy background, a white text colour and size `xl`
- **WHEN** the demo page is loaded
- **THEN** the enabled button is labelled "Pay" and is rendered with a navy background, white text and the `xl` font size, and both counters show 0
