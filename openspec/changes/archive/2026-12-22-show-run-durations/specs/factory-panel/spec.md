# Spec Delta

## ADDED Requirements

### Requirement: Running attempt duration
While an attempt is running, its table SHALL show the time elapsed since the attempt started, growing without a new event. A finished attempt SHALL show its final duration.

#### Scenario: Attempt in progress
- **GIVEN** an active run whose attempt started 65 seconds ago
- **WHEN** the run screen is opened
- **THEN** the attempt shows a duration of about 1 minute 5 seconds that keeps growing

### Requirement: Total run time
The result screen SHALL show the time the run executed, from the start of execution to the status that ended it, not counting the wait for a human decision. A run that never started execution SHALL show none.

#### Scenario: Decision made later
- **GIVEN** a run that executed for 3 seconds and was accepted an hour later
- **WHEN** the result screen is shown
- **THEN** it shows a total run time of 3 seconds

#### Scenario: Never started
- **WHEN** the run was stopped before execution started
- **THEN** no total run time is shown
