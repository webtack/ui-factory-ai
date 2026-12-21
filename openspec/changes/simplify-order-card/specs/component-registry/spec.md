# Spec Delta

## MODIFIED Requirements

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

### Requirement: Components listing
The local API SHALL provide the supported components with their ids, labels, parameter declarations and checks (the id and title of every check the checker runs for that component) without requiring a clean working tree.

#### Scenario: Listing
- **WHEN** a client requests the components
- **THEN** the response lists each supported component's id, label, the parameters it declares and its checks

#### Scenario: Checks come from the checker
- **WHEN** a check is added to the checker's `button` folder and committed
- **THEN** the next listing includes it without any other file being edited

## ADDED Requirements

### Requirement: Checks have titles
Every check the checker runs, including `build` and the shared checks, SHALL have an id and a human-readable title that states what is verified, so that a person approving a card and the executor can read what will be checked.

#### Scenario: Every listed check has a title
- **WHEN** the components are listed
- **THEN** every check in the response has a non-empty id and a non-empty title
