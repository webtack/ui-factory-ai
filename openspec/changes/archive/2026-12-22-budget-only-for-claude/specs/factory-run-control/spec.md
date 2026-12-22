# Spec Delta

## MODIFIED Requirements

### Requirement: Budget limit
The system SHALL refuse to start a run with the `claude` executor unless a budget limit greater than zero is configured. The `stub` executor calls no model: it SHALL NOT require a budget, SHALL ignore a supplied one and SHALL record the run budget as zero. A run SHALL be bounded by the attempt limit and, with `claude`, the budget, and SHALL NOT have a wall-clock time limit.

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
