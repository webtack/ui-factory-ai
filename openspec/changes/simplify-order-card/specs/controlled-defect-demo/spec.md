# Spec Delta

## MODIFIED Requirements

### Requirement: Corrected version accepted by checks
Running the factory on the corrected version SHALL end with the checker exiting 0 and the run status `passed-awaiting-human`.

#### Scenario: Fix passes
- **WHEN** the demo runs the checker on the corrected SHA
- **THEN** every check in the report is `passed` and the report contains no `visual-reference` check
