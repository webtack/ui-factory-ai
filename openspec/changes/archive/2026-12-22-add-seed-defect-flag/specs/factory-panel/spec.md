# Spec Delta

## ADDED Requirements

### Requirement: Seeded defect is labelled
The panel SHALL show a `Seeded defect` label with a statement that the defect was injected on purpose and is not an agent mistake: on the order and card screens while the server is in seeded defect mode, and on the screens of a seeded run. The run history SHALL mark seeded runs.

#### Scenario: Before the start
- **WHEN** the order screen is opened while the server is in seeded defect mode
- **THEN** the label is shown

#### Scenario: Run and result
- **WHEN** a seeded run is opened while it runs or after it ended
- **THEN** the label is shown

#### Scenario: History
- **WHEN** the run history lists a seeded run and an ordinary one
- **THEN** only the seeded one is marked

#### Scenario: Ordinary run
- **WHEN** a run without a seeded defect is opened on a server without the mode
- **THEN** no label is shown
