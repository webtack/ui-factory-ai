# Spec Delta

## MODIFIED Requirements

### Requirement: Approved checker digest
The system SHALL take the manifest root hash of the checker as the run's checker digest, either supplied by the caller (a digest a human approved) or, when none is supplied, computed by the controller from the snapshot of the base commit. The system SHALL refuse to start a run when the computed root hash differs from the run's digest, and SHALL NOT refresh the digest during a run.

#### Scenario: Digest mismatch
- **GIVEN** a supplied digest `D`
- **WHEN** the computed manifest root hash is not `D`
- **THEN** the run does not start and the isolation record states the mismatch

#### Scenario: Digest computed automatically
- **GIVEN** a run created without a checker digest on a clean working tree
- **WHEN** the run is created
- **THEN** the run's digest equals the manifest root hash of the snapshot of the base commit and its source is recorded as `auto`

#### Scenario: Automatic digest is not refreshed
- **GIVEN** a run with an `auto` digest
- **WHEN** a file of the snapshot changes before or during the executor phase
- **THEN** the run ends as `isolation-violation` and the checker does not run

#### Scenario: Source is visible
- **WHEN** a run ends in any status
- **THEN** the isolation record and the run record state the digest and whether its source was `supplied` or `auto`

## ADDED Requirements

### Requirement: Checker digest source
The system SHALL record the digest source (`supplied` or `auto`) in the run record and the isolation record. The documentation SHALL state that an `auto` digest identifies the checker version used but does not show that a human reviewed it.

#### Scenario: Supplied digest
- **GIVEN** a run created with a checker digest
- **WHEN** the run is created
- **THEN** its record states the source `supplied`

#### Scenario: Meaning of an automatic digest
- **WHEN** a reader looks up the `auto` digest in the documentation
- **THEN** it states that the digest identifies the checker version used and does not show that a human reviewed it
