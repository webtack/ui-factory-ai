# Spec Delta

## REMOVED Requirements

### Requirement: Result screen
**Reason**: The component folder and its file list replace the source path, the list of changed files and the full diff.
**Migration**: See "Result screen content". The diff of an attempt remains in `diff.patch` in the run directory and in the local API.

## ADDED Requirements

### Requirement: Result screen content
The panel SHALL show the verdict, a table of checks with the status `passed`, `failed` or `not-run`, the verified commit SHA, a preview of the built component and links to the evidence. It SHALL NOT show a source file path, a list of changed files or a diff.

#### Scenario: Not-run is not passed
- **WHEN** a check has status `not-run`
- **THEN** the panel shows it as "not run" and does not count it as passed

#### Scenario: Component shown
- **WHEN** an attempt has a build
- **THEN** the result screen shows the sandboxed preview of that build

#### Scenario: Evidence reachable
- **WHEN** the result screen of a run with a verified commit is open
- **THEN** it offers links to `report.md`, `report.json` and `checker.log`

#### Scenario: No change listing
- **WHEN** the verified attempt changed files of the component
- **THEN** the screen shows neither a list of changed files nor a diff

#### Scenario: No build
- **WHEN** the attempt has no verified commit or no build exists
- **THEN** the panel shows no preview and says that there is none

### Requirement: Working state is visible
While a run is active the panel SHALL show which stage it is in, an activity indicator and the time elapsed in that stage. The elapsed time SHALL NOT limit the run.

#### Scenario: Executor is working
- **WHEN** the executor is running and has emitted no event for a while
- **THEN** the run screen shows the executor stage, the indicator and a growing elapsed time

#### Scenario: Activity listed
- **WHEN** the controller reports that the executor edits `src/button/button.css`
- **THEN** the progress list names that action and file

#### Scenario: Reload during a run
- **WHEN** the page is reloaded while a stage is running
- **THEN** the elapsed time counts from the start of the stage, not from the reload

#### Scenario: Run ended
- **WHEN** the run is no longer active
- **THEN** no activity indicator or running timer is shown

### Requirement: Pending request is visible
After a person presses a button that sends a request to the controller, the panel SHALL show that it is waiting and SHALL NOT accept a second press until the answer arrives.

#### Scenario: Create run
- **WHEN** the user presses "Create run" and the controller has not answered yet
- **THEN** the button is disabled and shows that the run is being created

### Requirement: Executor cost is shown
The run and result screens SHALL show the recorded cost of each attempt and the total next to the run budget, marked as an estimate. A cost that is not known SHALL be shown as unknown and never as zero.

#### Scenario: Reported cost
- **WHEN** two attempts reported $0.10 and $0.20 with a budget of $1
- **THEN** the panel shows both and a total of about $0.30 of $1, marked as an estimate

#### Scenario: Partly unknown
- **WHEN** one attempt reported a cost and another was stopped before reporting
- **THEN** the panel shows the second as unknown and the total as at least the reported amount

#### Scenario: No model
- **WHEN** the executor is the stub
- **THEN** the panel says that no model was called
