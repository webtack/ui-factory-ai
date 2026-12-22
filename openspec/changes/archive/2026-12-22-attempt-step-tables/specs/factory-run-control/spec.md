# Spec Delta

## ADDED Requirements

### Requirement: Check progress is logged as it happens
The system SHALL append an event when the checker starts a check and when it reports its result, while the checker is still running. After the checker ends, the latest result event of every reported check SHALL match the report.

#### Scenario: Live results
- **WHEN** `build` has passed and a browser check is running
- **THEN** the event log already holds the `build` result and the start of that check

#### Scenario: Report differs
- **WHEN** a check reported `passed` as progress and the final report says `not-run`
- **THEN** a later event records `not-run`

#### Scenario: Stopped
- **WHEN** the run is stopped while a check is running
- **THEN** no result is logged for that check
