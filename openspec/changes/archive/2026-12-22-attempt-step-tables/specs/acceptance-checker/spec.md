# Spec Delta

## ADDED Requirements

### Requirement: Progress is reported while checking
The checker SHALL print a progress line when each check starts and when it has a result, with the check id, status and reason. Progress lines SHALL NOT replace the report: `report.json` and the exit code stay the only source of the verdict.

#### Scenario: Before the run ends
- **WHEN** the first browser check has finished and others have not
- **THEN** its result has already been printed

#### Scenario: Environment error after a result
- **WHEN** the checker fails to run after some checks reported progress
- **THEN** the report lists no check as `failed`
