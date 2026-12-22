# Spec Delta

## MODIFIED Requirements

### Requirement: Code behind a step is readable
The system SHALL provide, read-only, the source of each check and of the executor adapter as committed at the run's base commit. The source of a check SHALL be the file that holds only that check. A request SHALL NOT be able to name a file path.

#### Scenario: Check source
- **WHEN** the source of `focus-reachable` is requested
- **THEN** the file that defines only that check is returned

#### Scenario: Checker changed later
- **WHEN** the checker was changed after the run
- **THEN** the returned code is still the code the run used

#### Scenario: Not available
- **WHEN** the base commit cannot be read
- **THEN** the request fails and no other version is returned
