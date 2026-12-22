## MODIFIED Requirements

### Requirement: Clean pinned start
The system SHALL refuse to start a run when the working tree has uncommitted changes outside `evidence/` and SHALL record the base commit SHA at start.

#### Scenario: Dirty tree
- **WHEN** a run is requested with uncommitted changes outside `evidence/`
- **THEN** the run is rejected with an explanation and no executor is started

#### Scenario: Re-recorded evidence
- **WHEN** a run is requested and the only uncommitted changes are under `evidence/`
- **THEN** the run is not rejected for an unclean tree
