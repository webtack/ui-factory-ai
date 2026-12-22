# Spec Delta

## ADDED Requirements

### Requirement: Executor usage is recorded
For each attempt that ran an executor the system SHALL record the estimated cost and token counts the executor reported, or that they are unknown, or that no model was called. It SHALL NOT record zero in place of an unknown value.

#### Scenario: Reported
- **WHEN** the executor ends with a usage report
- **THEN** the run record holds that attempt's cost and token counts

#### Scenario: Failed attempt counted
- **WHEN** an attempt is rejected by the checker
- **THEN** its usage stays in the run record

#### Scenario: No report
- **WHEN** the executor is stopped or ends without a usage report
- **THEN** the attempt's usage is recorded as unknown

#### Scenario: Stub
- **WHEN** the attempt used the stub
- **THEN** the usage states that no model was called
