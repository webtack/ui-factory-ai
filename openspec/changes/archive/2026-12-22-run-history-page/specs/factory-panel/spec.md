# Spec Delta

## ADDED Requirements

### Requirement: Run history page
The panel SHALL offer a `Runs` page that lists the runs the controller reports, newest first, each with its start time, id, component, instruction, number of attempts and status in the same wording as the run's own screens. The page itself SHALL NOT offer any action on a run.

#### Scenario: Earlier runs listed
- **WHEN** the page is opened and two runs exist
- **THEN** both are listed, the newer one first

#### Scenario: Status is not overstated
- **WHEN** a listed run has status `passed-awaiting-human`
- **THEN** its row reads "Checks passed, awaiting human acceptance"

#### Scenario: No runs
- **WHEN** there are no runs
- **THEN** the page says so

#### Scenario: List cannot be loaded
- **WHEN** the controller cannot return the list
- **THEN** the page shows an error and does not say that there are no runs

#### Scenario: Unreadable run
- **WHEN** a run is reported as unreadable
- **THEN** its row shows the id, says the record cannot be read and cannot be opened

### Requirement: Opening a run from history
Selecting a run on the `Runs` page SHALL open it on the screen that matches its status, with the same content and actions as when that run was followed directly. While the run is loading, the panel SHALL say so and SHALL NOT show the order form.

#### Scenario: Decide an earlier run
- **WHEN** the user opens a run with status `passed-awaiting-human` from the list
- **THEN** the result screen offers "Accept" and "Decline", neither already chosen

#### Scenario: Decided run
- **WHEN** the user opens an accepted or declined run from the list
- **THEN** the result screen shows the recorded decision and offers no new one

#### Scenario: Loading
- **WHEN** a run is opened and its data has not arrived yet
- **THEN** the panel shows a loading message and no order form

### Requirement: Interrupted runs are marked
The `Runs` page SHALL mark a run whose status is in progress (`executing`, `checking` or `rejected`) but which this server is not executing as "not running in this server". It SHALL NOT claim that the run has ended.

#### Scenario: Server restarted during a run
- **WHEN** a run is stored as `executing` and this server is not executing it
- **THEN** its row carries the mark, and opening it offers to stop it

#### Scenario: Run in progress
- **WHEN** this server is executing the run
- **THEN** its row carries no mark
