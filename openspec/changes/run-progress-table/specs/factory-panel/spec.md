# Spec Delta

## ADDED Requirements

### Requirement: Progress table
The run and result screens SHALL show a table with a row for the executor, a row for every check and a column for every started attempt. A check cell SHALL read `passed`, `failed` or `not run` as the checker reported it, `checking` while the checker is running that attempt, and `-` when there is no result. The table SHALL state each attempt's verdict and duration.

#### Scenario: Two attempts
- **WHEN** attempt 1 failed `focus-reachable` and attempt 2 passed it
- **THEN** the `focus-reachable` row shows `failed` under attempt 1 and `passed` under attempt 2

#### Scenario: Checker running
- **WHEN** the checker is running attempt 2 and has reported no result for it
- **THEN** the check cells of attempt 2 read `checking` and none reads `passed`

#### Scenario: No result
- **WHEN** an attempt ended without a result for a check, for example the run was stopped
- **THEN** that cell reads `-`

#### Scenario: Invalid attempt
- **WHEN** an attempt is invalid
- **THEN** its verdict reads `invalid` even if its checks passed

#### Scenario: Reload
- **WHEN** the page of a run with two attempts is reloaded
- **THEN** the table shows both attempts again

### Requirement: Change between attempts
When two or more valid attempts have check results, the table SHALL show a `Change` column comparing the two latest of them: `fixed` (failed, then passed), `broken` (passed, then failed), `still failing` (failed twice) or `=` (passed twice). When either of the two has no `passed` or `failed` result for a check, its cell SHALL read `-`.

#### Scenario: Repaired check
- **WHEN** a check failed in attempt 1 and passed in attempt 2
- **THEN** its `Change` cell reads `fixed`

#### Scenario: Regression
- **WHEN** a check passed in attempt 1 and failed in attempt 2
- **THEN** its `Change` cell reads `broken`

#### Scenario: Not run is not compared
- **WHEN** a check was `not run` in one of the two compared attempts
- **THEN** its `Change` cell reads `-`

#### Scenario: One attempt
- **WHEN** only one attempt has check results
- **THEN** the table has no `Change` column

### Requirement: Code diff per attempt
The progress table SHALL have a `Code diff` row that lets the person open the recorded diff of each attempt below the table, stating which attempt it is and that it is compared with the version before it. The diff SHALL be loaded only when opened, shown as plain text with added and removed lines told apart, and SHALL NOT be linked to a single check.

#### Scenario: Open a diff
- **WHEN** the person opens the diff of attempt 2
- **THEN** the panel shows the recorded diff of attempt 2 against attempt 1, with added and removed lines marked

#### Scenario: First attempt
- **WHEN** the person opens the diff of attempt 1
- **THEN** it is stated as compared with the version the run started from

#### Scenario: No diff recorded
- **WHEN** an attempt has no recorded diff, for example the executor is still working
- **THEN** its cell reads `-` and offers nothing to open

#### Scenario: Empty diff
- **WHEN** the recorded diff of an attempt is empty
- **THEN** the panel states that the attempt changed nothing

#### Scenario: Diff cannot be read
- **WHEN** the diff cannot be loaded from the controller
- **THEN** the panel shows an error instead of an empty diff

### Requirement: Attempt evidence in the panel
The progress table SHALL have an `Evidence` row that lets the person open each attempt's task, feedback, checker report, checker log and commit SHA below the table, naming the attempt and the file. The files SHALL be shown as plain text. Executor logs SHALL NOT be offered.

#### Scenario: Open a report
- **WHEN** the person opens `report.md` of attempt 1
- **THEN** the panel shows the text of that report, naming attempt 1

#### Scenario: Feedback of a fix attempt
- **WHEN** attempt 2 followed a rejection
- **THEN** its `feedback.md` can be opened, and attempt 1 offers none

#### Scenario: Not yet written
- **WHEN** the checker has not finished an attempt
- **THEN** its report is not offered

#### Scenario: File cannot be read
- **WHEN** an offered file cannot be loaded
- **THEN** the panel shows an error and no empty content

### Requirement: Demo record page
The panel SHALL offer a `Demo record` page showing the run recorded in `evidence/`: its summary, run id, final status, and the same progress table with diffs and evidence. It SHALL state that the defect was seeded on purpose and is not an agent mistake, and SHALL NOT offer to accept, decline, stop or start anything.

#### Scenario: Record shown
- **WHEN** the page is opened and `evidence/` holds a record
- **THEN** it shows the rejected attempt, the passing attempt and the seeded-defect statement

#### Scenario: Status is not overstated
- **WHEN** the recorded status is `passed-awaiting-human`
- **THEN** the page reads "Checks passed, awaiting human acceptance" and offers no decision

#### Scenario: No record
- **WHEN** `evidence/` holds no record
- **THEN** the page says there is none and how to create one

## MODIFIED Requirements

### Requirement: Run screen
The panel SHALL show the current stage, the attempt number with the configured limit, a live preview of the component under test, the progress table, the event log as readable events, collapsed until opened, and a stop button.

#### Scenario: Progress events
- **WHEN** the controller emits "build passed" and "focus-reachable failed"
- **THEN** the progress table shows both results and the event log lists both events in order, without showing the agent's full conversation

### Requirement: Working state is visible
While a run is active the panel SHALL show which stage it is in, an activity indicator and the time elapsed in that stage. The elapsed time SHALL NOT limit the run.

#### Scenario: Executor is working
- **WHEN** the executor is running and has emitted no event for a while
- **THEN** the run screen shows the executor stage, the indicator and a growing elapsed time

#### Scenario: Activity listed
- **WHEN** the controller reports that the executor edits `src/button/button.css`
- **THEN** the executor cell of that attempt names that action and file, and so does the event log

#### Scenario: Reload during a run
- **WHEN** the page is reloaded while a stage is running
- **THEN** the elapsed time counts from the start of the stage, not from the reload

#### Scenario: Run ended
- **WHEN** the run is no longer active
- **THEN** no activity indicator or running timer is shown

### Requirement: Result screen content
The panel SHALL show the verdict, the progress table, the count of passed, failed and not run checks of the latest attempt, the verified commit SHA, a preview of the built component and links to the evidence. Outside the code diff the person opens, it SHALL NOT show a source file path or a list of changed files.

#### Scenario: Not-run is not passed
- **WHEN** a check has status `not-run`
- **THEN** the panel shows it as "not run" and does not count it as passed

#### Scenario: Component shown
- **WHEN** an attempt has a build
- **THEN** the result screen shows the sandboxed preview of that build

#### Scenario: Evidence reachable
- **WHEN** the result screen of a run with a verified commit is open
- **THEN** it offers to open `report.md`, `report.json` and `checker.log` of that attempt

#### Scenario: No change listing
- **WHEN** the verified attempt changed files of the component
- **THEN** the screen shows no list of changed files and no diff until the person opens one

#### Scenario: No build
- **WHEN** the attempt has no verified commit or no build exists
- **THEN** the panel shows no preview and says that there is none

### Requirement: Reasons are shown only when there are any
Below the progress table the panel SHALL list the reason of every check result that has one, naming the check and the attempt. When no result has a reason, it SHALL show no list.

#### Scenario: All checks passed
- **WHEN** no check result of any attempt has a reason
- **THEN** no list of reasons is shown

#### Scenario: A check failed or did not run
- **WHEN** a check failed in attempt 1 and passed in attempt 2
- **THEN** the list shows the attempt 1 reason with the check and the attempt
