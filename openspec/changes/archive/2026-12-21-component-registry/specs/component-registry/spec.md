# Component Registry Specification

## Purpose
Defines which UI components the factory supports, so that a requirement card can only be accepted for a component that has independent checks.

## ADDED Requirements

### Requirement: Supported components come from the checker
The system SHALL treat a component as supported if and only if the checker has a folder for it that declares an id and a label and contains at least one check. The only supported component SHALL be `button` (label "Save button"). The list SHALL be read from the checker, not from a separate list kept elsewhere.

#### Scenario: Button is supported
- **WHEN** the supported components are listed
- **THEN** the list contains `button` with the label "Save button" and nothing else

#### Scenario: Folder without checks is not supported
- **GIVEN** a component folder that declares an id but contains no check
- **WHEN** the supported components are listed
- **THEN** that component is not in the list

### Requirement: Card component is validated
The system SHALL reject a requirement card whose `component` is not a supported component id, whether the card was drafted by the planner, written by hand, sent to the API, passed to the CLI or edited. Rejection SHALL name the unsupported value and the supported ids. A card that omits `component` SHALL get `button`.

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
The local API SHALL provide the supported components with their ids and labels without requiring a clean working tree.

#### Scenario: Listing
- **WHEN** a client requests the components
- **THEN** the response lists each supported component's id and label
