# Spec Delta

## ADDED Requirements

### Requirement: Run list
The controller's local API SHALL list every run in the runs directory, each with its id, status, component, instruction when the card has one, creation time, number of attempts, card hash and whether this server is currently executing it. Listing SHALL NOT change any run.

#### Scenario: Runs listed
- **WHEN** the list is requested and the runs directory holds two runs
- **THEN** both are returned with their status, component, creation time and number of attempts

#### Scenario: Run in progress
- **WHEN** the list is requested while this server executes run R
- **THEN** only R is reported as being executed

#### Scenario: Unreadable record
- **WHEN** the record of one run cannot be read
- **THEN** the list still succeeds, that run is returned with its id and marked unreadable, and the other runs are returned in full

#### Scenario: No runs
- **WHEN** the runs directory is empty or does not exist
- **THEN** the list is empty
