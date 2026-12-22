## ADDED Requirements

### Requirement: Component result is shown
For a run that has a component result, the result screen SHALL show the path of its folder and the list of its files.

#### Scenario: Passed run
- **WHEN** the result screen of a run that passed is opened
- **THEN** it shows `runs/<run-id>/component/` and the files in it

#### Scenario: No result
- **WHEN** the run has no component result
- **THEN** no component folder is stated
