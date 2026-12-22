# Spec Delta

## MODIFIED Requirements

### Requirement: Executor cost is shown
The run and result screens SHALL show the recorded cost of each attempt and the total, marked as an estimate, next to the run budget when that budget is greater than zero. A run with a budget of zero SHALL be shown without a budget. A cost that is not known SHALL be shown as unknown and never as zero.

#### Scenario: Reported cost
- **WHEN** two attempts reported $0.10 and $0.20 with a budget of $1
- **THEN** the panel shows both and a total of about $0.30 of $1, marked as an estimate

#### Scenario: Partly unknown
- **WHEN** one attempt reported a cost and another was stopped before reporting
- **THEN** the panel shows the second as unknown and the total as at least the reported amount

#### Scenario: No model
- **WHEN** the executor is the stub
- **THEN** the panel says that no model was called

#### Scenario: No budget to show
- **WHEN** a run has a recorded budget of zero
- **THEN** the cost summary names no budget amount
