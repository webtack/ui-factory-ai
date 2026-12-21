# component-registry Specification

## Purpose
Defines which UI components the factory supports, so that a requirement card can only be accepted for a component that has independent checks.

## Requirements

### Requirement: Supported components come from the checker
The system SHALL treat a component as supported if and only if the checker has a folder for it that declares an id and a label and contains at least one check. The only supported component SHALL be `button` (label "Button"). The list SHALL be read from the checker, not from a separate list kept elsewhere.

#### Scenario: Button is supported
- **WHEN** the supported components are listed
- **THEN** the list contains `button` with the label "Button" and nothing else

#### Scenario: Folder without checks is not supported
- **GIVEN** a component folder that declares an id but contains no check
- **WHEN** the supported components are listed
- **THEN** that component is not in the list

### Requirement: Card component is validated
The system SHALL reject a requirement card whose `component` is not a supported component id, whether the card was sent to the API, passed to the CLI, created on the order screen or edited. Rejection SHALL name the unsupported value and the supported ids. A card that omits `component` SHALL get `button`.

#### Scenario: Unsupported component
- **WHEN** a card with `component` set to `modal` is submitted
- **THEN** it is rejected with a message naming `modal` and listing `button`, and no run is created

#### Scenario: Supported component
- **WHEN** a card with `component` set to `button` is submitted
- **THEN** it passes validation

#### Scenario: Legacy value is read
- **GIVEN** a stored card whose `component` is the legacy text `Save button`
- **WHEN** the card is read
- **THEN** it is treated as `button`

### Requirement: Component is checked again at start
The system SHALL check the approved card's component against the pinned checker snapshot when a run starts, and SHALL refuse to start when the snapshot does not support it.

#### Scenario: Unsupported at start
- **GIVEN** an approved run whose component is not supported by the pinned snapshot
- **WHEN** the run is started
- **THEN** it does not start, no executor is launched and the reason is recorded

### Requirement: Components listing
The local API SHALL provide the supported components with their ids, labels, parameter declarations and checks (the id and title of every check the checker runs for that component) without requiring a clean working tree.

#### Scenario: Listing
- **WHEN** a client requests the components
- **THEN** the response lists each supported component's id, label, the parameters it declares and its checks

#### Scenario: Checks come from the checker
- **WHEN** a check is added to the checker's `button` folder and committed
- **THEN** the next listing includes it without any other file being edited

### Requirement: Components declare parameters
A component MAY declare parameters in the checker. The `button` component SHALL declare a `text` (free text of 1 to 40 characters), a `background` colour and a `color` (text colour), both chosen from one fixed palette of four named colours, and a `size` chosen from `small`, `normal` and `xl`. Each palette entry SHALL have an id, a label and a concrete colour value; each size SHALL have an id, a label and a concrete font size.

#### Scenario: Button parameters are declared
- **WHEN** the supported components are listed
- **THEN** `button` declares `text`, `background`, `color` and `size`, the two colour parameters offer the same palette, and `size` offers `small`, `normal` and `xl`

#### Scenario: Component without parameters
- **GIVEN** a supported component that declares no parameters
- **WHEN** the supported components are listed
- **THEN** it is listed with an empty parameter declaration and a card for it needs no params

### Requirement: Parameters have defaults
Each parameter a component declares SHALL declare a default value. For `button` the defaults SHALL be text "Зберегти", background `navy`, color `white` and size `normal`, and they SHALL be palette and size values, so the default colour pair meets the contrast threshold.

#### Scenario: Defaults are listed
- **WHEN** the supported components are listed
- **THEN** `button` lists the defaults "Зберегти", `navy`, `white` and `normal`

### Requirement: Parameter options live in the checker
The palette and the sizes SHALL be declared only in the checker, so that validation, the panel, the task text and the checks use the same values.

#### Scenario: One source
- **WHEN** the panel offers colours and sizes and the checker verifies them
- **THEN** both use the palette and sizes declared in the checker, with no copy kept elsewhere

### Requirement: Card params are validated
The system SHALL reject a card whose `params` do not match the parameters its component declares (unknown parameter, bad text, colour outside the palette, size not offered), wherever a card is accepted. Rejection SHALL name the offending parameter and the allowed values. A card without `params`, or without some parameter, SHALL remain valid and SHALL get the declared default for each parameter it omits.

#### Scenario: Colour outside the palette
- **WHEN** a card for `button` with `background` set to `hotpink` is submitted and `hotpink` is not in the palette
- **THEN** it is rejected with a message naming `background`, `hotpink` and the palette ids, and no run is created

#### Scenario: Unknown size
- **WHEN** a card for `button` with `size` set to `huge` is submitted
- **THEN** it is rejected with a message naming `size`, `huge` and the sizes `small`, `normal`, `xl`

#### Scenario: Omitted parameter takes its default
- **WHEN** a card for `button` with `params` that give no `size` is submitted
- **THEN** it passes validation and its effective size is `normal`

#### Scenario: Card without params takes the defaults
- **WHEN** a card for `button` without `params` is submitted
- **THEN** it passes validation and its effective params are text "Зберегти", background `navy`, color `white` and size `normal`

#### Scenario: Empty text
- **WHEN** a card for `button` with an empty `text` is submitted
- **THEN** it is rejected with a message naming `text`

#### Scenario: Valid params
- **WHEN** a card for `button` with a text, two palette colour ids and a size is submitted
- **THEN** it passes validation

#### Scenario: Params at start
- **GIVEN** an approved run whose params are not valid for the pinned checker snapshot
- **WHEN** the run is started
- **THEN** it does not start, no executor is launched and the reason is recorded

### Requirement: Checks have titles
Every check the checker runs, including `build` and the shared checks, SHALL have an id and a human-readable title that states what is verified, so that a person approving a card and the executor can read what will be checked.

#### Scenario: Every listed check has a title
- **WHEN** the components are listed
- **THEN** every check in the response has a non-empty id and a non-empty title

### Requirement: Components declare their source file
Each supported component SHALL declare in the checker the repository path of its source file, and the components listing SHALL return it.

#### Scenario: Button source
- **WHEN** a client requests the components
- **THEN** the `button` entry carries the path `src/button/Button.tsx`

#### Scenario: Missing source
- **WHEN** a component's declaration has no source path
- **THEN** it is not listed as supported and the reason names the missing field
