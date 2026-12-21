# Spec Delta

## MODIFIED Requirements

### Requirement: Checks are selected by component
The checker SHALL accept a component id (`--component`, default `button`) and SHALL run only that component's checks together with the shared checks (`build`, `a11y-scan`). The component SHALL come from the caller, never from reading a requirement card. An unknown component, or a component without checks, SHALL end the run as an environment error (exit code 2) with no check reported as passed or failed.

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

#### Scenario: No visual comparison check
- **WHEN** the checker runs for `button`
- **THEN** the report contains no `visual-reference` check

## REMOVED Requirements

### Requirement: Visual comparison only with a reference
**Reason**: No mechanism exists to supply a reference image, so the check was always `not-run` and showed a row that could never change. Reporting a check that cannot run adds noise and teaches readers to ignore `not-run`.
**Migration**: The report and the panel no longer contain `visual-reference`. The documentation states that the checker does not compare screenshots. A future change that adds a way to provide a reference image adds the check back together with that mechanism.
