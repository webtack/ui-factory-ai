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
The local API SHALL provide the supported components with their ids, labels and checks (the id and title of every check the checker runs for that component) without requiring a clean working tree.

#### Scenario: Listing
- **WHEN** a client requests the components
- **THEN** the response lists each supported component's id, label and checks, with no parameter declaration

#### Scenario: Checks come from the checker
- **WHEN** a check file is added to the checker's `button` folder, listed there and committed
- **THEN** the next listing includes it without any file outside that folder being edited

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

### Requirement: One file per check
The checker SHALL hold each check in its own file, named by the check's id. A component whose list names a check file that is missing or defines another id SHALL NOT be supported.

#### Scenario: One check in a file
- **WHEN** the file of a listed check is read
- **THEN** it defines that check and no other

#### Scenario: Report order
- **WHEN** the `button` component is checked
- **THEN** the report lists `build`, `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`, `disabled-inert`, `no-form-submit`, `a11y-scan` in this order

#### Scenario: Name and definition disagree
- **GIVEN** a listed check file whose name carries another id than it defines
- **WHEN** the supported components are listed
- **THEN** that component is not in the list
