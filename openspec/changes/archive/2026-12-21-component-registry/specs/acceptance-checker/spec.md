## ADDED Requirements

### Requirement: Checks are selected by component
The checker SHALL accept a component id (`--component`, default `button`) and SHALL run only that component's checks together with the shared checks (`build`, `a11y-scan`, `visual-reference`). The component SHALL come from the caller, never from reading a requirement card. An unknown component, or a component without checks, SHALL end the run as an environment error (exit code 2) with no check reported as passed or failed.

#### Scenario: Default component
- **WHEN** the checker runs without `--component`
- **THEN** it runs the `button` checks and the shared checks

#### Scenario: Unknown component
- **WHEN** the checker runs with `--component modal` and no such component exists
- **THEN** it exits with code 2 and reports no check as passed

#### Scenario: Other components' checks do not run
- **GIVEN** two components exist
- **WHEN** the checker runs for one of them
- **THEN** the report contains no check of the other component

### Requirement: Report names the component
The checker report SHALL state which component was checked.

#### Scenario: Component in the report
- **WHEN** the checker finishes for `button`
- **THEN** `report.json` and `report.md` name `button`
