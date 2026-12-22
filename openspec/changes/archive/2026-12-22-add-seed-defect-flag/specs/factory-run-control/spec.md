# Spec Delta

## ADDED Requirements

### Requirement: Seeded defect mode
When the factory is started in seeded defect mode, every attempt of a run SHALL receive the defective version of the component from the branch `demo/defect` and no fix. The checker, the limits and the status rules SHALL be those of any other run.

#### Scenario: All attempts rejected
- **GIVEN** the factory started with `--seed-defect` and default limits
- **WHEN** an approved run is started
- **THEN** three attempts fail with `focus-reachable` reported `failed` and the status is `handed-to-human`

#### Scenario: Mode not requested
- **WHEN** the factory is started without `--seed-defect`
- **THEN** no defect is injected

### Requirement: Seeded defect mode preconditions
The system SHALL refuse to start `run` or `serve` in seeded defect mode with an executor other than `stub`, or when the defective version is not available, and SHALL say why.

#### Scenario: Real executor
- **WHEN** the factory is started with `--seed-defect` and the `claude` executor
- **THEN** it exits with code 2, naming both options, and no executor is called

#### Scenario: Branch missing
- **WHEN** the factory is started with `--seed-defect` in a checkout without `demo/defect`
- **THEN** it exits with code 2, naming the branch, and no run is created

### Requirement: A seeded run is recorded
A run executed in seeded defect mode SHALL record that the defect was seeded, with the source ref and commit SHA. The command line output and the reported executor setup SHALL state the mode.

#### Scenario: Record
- **WHEN** a seeded run has started
- **THEN** its record names `demo/defect` and its SHA, also after the factory is restarted without the flag

#### Scenario: Ordinary run
- **WHEN** a run is executed without the mode
- **THEN** its record states no seeded defect
