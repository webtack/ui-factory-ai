# Spec Delta

## ADDED Requirements

### Requirement: Whole changed files are recorded
For each committed attempt the system SHALL record, apart from the attempt's diff, a diff against the same previous version that holds every line of each changed text file. It SHALL be readable the same way as the other evidence of the attempt. A binary file SHALL be named without its content.

#### Scenario: One line changed
- **WHEN** an attempt changes one line of a file of 100 lines
- **THEN** the record holds all lines of that file, with the old line removed and the new one added

#### Scenario: Fix attempt
- **WHEN** attempt 2 is committed
- **THEN** its record compares the files with attempt 1

#### Scenario: Discarded change
- **WHEN** the executor changed a file outside the component folder
- **THEN** the record does not hold that file
