# Spec Delta

## ADDED Requirements

### Requirement: Run panel link opens a new order
The `Run panel` link SHALL open the new order form from any page of the panel, also when a run is open or is being executed. Leaving a run this way SHALL NOT stop or change it, and the run SHALL stay reachable from the `Runs` page. The run screens SHALL NOT carry a separate `New order` link.

#### Scenario: From an opened run
- **WHEN** a run is open and the user selects `Run panel`
- **THEN** the panel shows the new order form and the address names no run

#### Scenario: From another page
- **WHEN** the user opens a run, goes to `Runs` or `Demo record` and selects `Run panel`
- **THEN** the panel shows the new order form, not that run

#### Scenario: Run in progress
- **WHEN** the open run is being executed and the user selects `Run panel`
- **THEN** the new order form is shown, the run is not stopped and selecting it on `Runs` shows its progress again
