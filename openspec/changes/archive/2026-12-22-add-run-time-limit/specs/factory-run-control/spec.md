# Spec Delta

## MODIFIED Requirements

### Requirement: Budget limit
The system SHALL refuse to start a run with the `claude` executor unless a budget limit greater than zero is configured. The `stub` executor calls no model: it SHALL NOT require a budget, SHALL ignore a supplied one and SHALL record the run budget as zero. A run SHALL be bounded by the attempt limit, the time limit and, with `claude`, the budget.

#### Scenario: No budget
- **WHEN** a run with the `claude` executor is started without a configured budget
- **THEN** it is refused

#### Scenario: Stub without a budget
- **WHEN** the factory is started without naming an executor and without a budget
- **THEN** it is not refused, the `stub` executor is used and the run records a budget of zero

#### Scenario: Budget given to the stub
- **WHEN** the factory is started with the `stub` executor and any budget value, valid or not
- **THEN** the value is ignored and the run records a budget of zero

#### Scenario: Budget shared across attempts
- **GIVEN** a `claude` run budget and a maximum number of attempts
- **WHEN** an attempt starts
- **THEN** the executor receives an equal share of the run budget, so that the shares of all attempts sum to at most the run budget

## ADDED Requirements

### Requirement: Run time limit
The system SHALL limit the wall-clock time of one run, counted from the start of execution and covering all attempts. The limit SHALL be configurable, SHALL be 10 minutes by default, SHALL be greater than zero and SHALL be recorded with the run's limits. Time spent before the start or waiting for the human decision SHALL NOT count.

#### Scenario: Default
- **WHEN** a run is created with default configuration
- **THEN** it records a time limit of 600 seconds

#### Scenario: Invalid value
- **WHEN** the factory is started with a time limit of zero or less
- **THEN** it is refused with a message naming the setting

#### Scenario: Waiting for a decision
- **GIVEN** a run in `passed-awaiting-human`
- **WHEN** the time limit would have passed since its start
- **THEN** the status stays `passed-awaiting-human`

### Requirement: Time limit hands the run to a human
When the time limit expires during execution, the system SHALL end the running processes, SHALL NOT start a later stage or attempt, and SHALL end the run as `handed-to-human` with a reason that names the limit. Such a run SHALL NOT be reported as passed. A stop by a human before expiry and an isolation violation SHALL take precedence.

#### Scenario: Hanging executor
- **GIVEN** a run whose executor never finishes
- **WHEN** the time limit expires
- **THEN** the executor process ends, the checker does not run and the status is `handed-to-human` with the limit in the reason

#### Scenario: Hanging check
- **WHEN** the time limit expires while the checker runs
- **THEN** the checker process ends, no further check result is logged and no further attempt starts

#### Scenario: Stopped first
- **WHEN** a human stops the run before the limit expires
- **THEN** the status is `stopped`
