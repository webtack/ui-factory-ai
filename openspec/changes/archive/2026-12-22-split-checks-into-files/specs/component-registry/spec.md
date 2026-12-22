# Spec Delta

## MODIFIED Requirements

### Requirement: Supported components come from the checker
The system SHALL treat a component as supported if and only if the checker has a folder for it that declares an id and a label and contains at least one check. The only supported component SHALL be `button` (label "Button"). The list SHALL be read from the checker, not from a separate list kept elsewhere.

#### Scenario: Button is supported
- **WHEN** the supported components are listed
- **THEN** the list contains `button` with the label "Button" and nothing else

#### Scenario: Folder without checks is not supported
- **GIVEN** a component folder that declares an id but contains no check
- **WHEN** the supported components are listed
- **THEN** that component is not in the list

### Requirement: Components listing
The local API SHALL provide the supported components with their ids, labels and checks (the id and title of every check the checker runs for that component) without requiring a clean working tree.

#### Scenario: Listing
- **WHEN** a client requests the components
- **THEN** the response lists each supported component's id, label and checks, with no parameter declaration

#### Scenario: Checks come from the checker
- **WHEN** a check file is added to the checker's `button` folder, listed there and committed
- **THEN** the next listing includes it without any file outside that folder being edited

## ADDED Requirements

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
