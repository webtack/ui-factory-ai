# Spec Delta

## MODIFIED Requirements

### Requirement: Handoff states
The panel SHALL show a distinct message for `handed-to-human`, `environment-error`, `isolation-violation` and `stopped`, naming the reason.

#### Scenario: Environment error
- **WHEN** the run ends with `environment-error`
- **THEN** the panel states the checker could not run and that this is not a detected defect

#### Scenario: Time limit
- **WHEN** the run ends with `handed-to-human` because its time limit expired
- **THEN** the panel names the time limit and does not state that the attempt limit was reached

## ADDED Requirements

### Requirement: Run time against the limit
While a run is active, the panel SHALL show the time elapsed since its execution started together with the run's time limit, and the elapsed time SHALL grow without a new event and SHALL NOT restart on a reload. A run without a recorded time limit SHALL show neither.

#### Scenario: Active run
- **GIVEN** a run with a time limit of 600 seconds that started 65 seconds ago
- **WHEN** the run screen is opened
- **THEN** it shows a run time of about 1 minute 5 seconds out of 10 minutes

#### Scenario: No recorded limit
- **WHEN** an active run has no recorded time limit
- **THEN** no run time line is shown
