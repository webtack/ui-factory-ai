# Spec Delta

## ADDED Requirements

### Requirement: Code drawer
Selecting the file of a row SHALL open its code in a drawer beside the tables, with syntax highlighting, line numbers and preserved indentation, as text and never as markup. The tables SHALL keep updating while it is open.

#### Scenario: Check code
- **WHEN** the person opens the file of the `activate-enter` row
- **THEN** the drawer shows that file scrolled to the check, with its lines highlighted

#### Scenario: Executor start
- **WHEN** the person opens the file of the executor start row
- **THEN** the drawer shows the executor adapter code and offers the task of that attempt

#### Scenario: Edit step
- **WHEN** the person opens the file of an edit row
- **THEN** the drawer shows the text the executor asked to replace and to write, and states that the attempt's diff shows what was kept

#### Scenario: Read step
- **WHEN** a row is a read or a search
- **THEN** it names the file and offers no code

#### Scenario: Code cannot be read
- **WHEN** the code cannot be loaded
- **THEN** the drawer shows an error and no empty content

## MODIFIED Requirements

### Requirement: Run screen
The panel SHALL show the current stage, the attempt number with the configured limit, a live preview of the component under test, the attempt tables, the event log as readable events, collapsed until opened, and a stop button.

#### Scenario: Progress events
- **WHEN** the controller emits "build passed" and "focus-reachable failed"
- **THEN** the table of that attempt shows both results and the event log lists both events in order, without showing the agent's full conversation

### Requirement: Result screen content
The panel SHALL show the verdict, the attempt tables, the count of passed, failed and not run checks of the latest attempt, the verified commit SHA, a preview of the built component and links to the evidence. Outside the attempt tables, the code drawer and the code diff the person opens, it SHALL NOT show a source file path or a list of changed files.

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
- **THEN** the screen shows no separate list of changed files and no code until the person opens it

#### Scenario: No build
- **WHEN** the attempt has no verified commit or no build exists
- **THEN** the panel shows no preview and says that there is none

### Requirement: Progress table
The run and result screens SHALL show one table per started attempt, with a numbered row for the executor start, each executor file action and each check, in the order they happened, naming the responsible file. A row SHALL appear only once its step has started. Each table SHALL state the attempt's verdict and duration.

#### Scenario: Two attempts
- **WHEN** attempt 1 failed `focus-reachable` and attempt 2 passed it
- **THEN** the table of attempt 1 shows it `failed` and the table of attempt 2 shows it `passed`

#### Scenario: Executor steps
- **WHEN** the executor reads one file and then edits another
- **THEN** two rows appear in that order, each naming its file

#### Scenario: Checker running
- **WHEN** the checker is running a check and has not reported its result
- **THEN** that row reads `checking`, and checks not yet started have no row

#### Scenario: No result
- **WHEN** an attempt ended while a check was running, for example the run was stopped
- **THEN** that row reads `-`

#### Scenario: No file actions
- **WHEN** the executor reports no file actions, such as the stub
- **THEN** the table has the executor start row followed by the checks

#### Scenario: Invalid attempt
- **WHEN** an attempt is invalid
- **THEN** its verdict reads `invalid` even if its checks passed

#### Scenario: Reload
- **WHEN** the page of a run with two attempts is reloaded
- **THEN** both tables appear again with the same rows

### Requirement: Change between attempts
When two or more valid attempts have check results, the panel SHALL show a comparison table of the checks with a `Change` column comparing the two latest of them: `fixed` (failed, then passed), `broken` (passed, then failed), `still failing` (failed twice) or `=` (passed twice). When either of the two has no `passed` or `failed` result for a check, its cell SHALL read `-`.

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
- **THEN** no comparison table is shown

### Requirement: Code diff per attempt
Each attempt table SHALL let the person open the recorded diff of that attempt, stating which attempt it is and that it is compared with the version before it. The diff SHALL be loaded only when opened, shown as plain text with added and removed lines told apart, and SHALL NOT be linked to a single check.

#### Scenario: Open a diff
- **WHEN** the person opens the diff of attempt 2
- **THEN** the panel shows the recorded diff of attempt 2 against attempt 1, with added and removed lines marked

#### Scenario: First attempt
- **WHEN** the person opens the diff of attempt 1
- **THEN** it is stated as compared with the version the run started from

#### Scenario: No diff recorded
- **WHEN** an attempt has no recorded diff, for example the executor is still working
- **THEN** its table offers no diff

#### Scenario: Empty diff
- **WHEN** the recorded diff of an attempt is empty
- **THEN** the panel states that the attempt changed nothing

#### Scenario: Diff cannot be read
- **WHEN** the diff cannot be loaded from the controller
- **THEN** the panel shows an error instead of an empty diff

### Requirement: Attempt evidence in the panel
Each attempt table SHALL let the person open that attempt's task, feedback, checker report, checker log and commit SHA, naming the attempt and the file. The files SHALL be shown as plain text. Executor logs SHALL NOT be offered.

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

### Requirement: Reasons are shown only when there are any
Below the attempt tables the panel SHALL list the reason of every check result that has one, naming the check and the attempt. When no result has a reason, it SHALL show no list.

#### Scenario: All checks passed
- **WHEN** no check result of any attempt has a reason
- **THEN** no list of reasons is shown

#### Scenario: A check failed or did not run
- **WHEN** a check failed in attempt 1 and passed in attempt 2
- **THEN** the list shows the attempt 1 reason with the check and the attempt

### Requirement: Working state is visible
While a run is active the panel SHALL show which stage it is in, an activity indicator and the time elapsed in that stage. The elapsed time SHALL NOT limit the run.

#### Scenario: Executor is working
- **WHEN** the executor is running and has emitted no event for a while
- **THEN** the run screen shows the executor stage, the indicator and a growing elapsed time

#### Scenario: Activity listed
- **WHEN** the controller reports that the executor edits `src/button/button.css`
- **THEN** the table of that attempt has a row naming that action and file, and so does the event log

#### Scenario: Reload during a run
- **WHEN** the page is reloaded while a stage is running
- **THEN** the elapsed time counts from the start of the stage, not from the reload

#### Scenario: Run ended
- **WHEN** the run is no longer active
- **THEN** no activity indicator or running timer is shown

### Requirement: Demo record page
The panel SHALL offer a `Demo record` page showing the run recorded in `evidence/`: its summary, run id, final status, and the same attempt tables with code, diffs and evidence. It SHALL state that the defect was seeded on purpose and is not an agent mistake, and SHALL NOT offer to accept, decline, stop or start anything.

#### Scenario: Record shown
- **WHEN** the page is opened and `evidence/` holds a record
- **THEN** it shows the rejected attempt, the passing attempt and the seeded-defect statement

#### Scenario: Status is not overstated
- **WHEN** the recorded status is `passed-awaiting-human`
- **THEN** the page reads "Checks passed, awaiting human acceptance" and offers no decision

#### Scenario: No record
- **WHEN** `evidence/` holds no record
- **THEN** the page says there is none and how to create one
