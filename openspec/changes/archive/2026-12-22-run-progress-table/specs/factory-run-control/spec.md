# Spec Delta

## ADDED Requirements

### Requirement: Demo record is readable
The local API SHALL serve the run recorded in `evidence/` of the project read-only: its record, results, events, summary and the same attempt evidence files it serves for a run. It SHALL NOT serve executor logs from it and SHALL NOT change it.

#### Scenario: Record read
- **WHEN** a client reads the demo record
- **THEN** it receives the recorded status, attempts, check reports and events

#### Scenario: Executor log
- **WHEN** a client asks for `executor.log` of the record
- **THEN** the request is refused

#### Scenario: No record
- **WHEN** `evidence/` holds no run record
- **THEN** the API answers that there is none

#### Scenario: Read only
- **WHEN** a client sends a decision or a start for the demo record
- **THEN** the request is refused and the files are unchanged
