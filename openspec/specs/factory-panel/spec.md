# factory-panel Specification

## Purpose

Defines the web panel through which a person orders a component, supervises a factory run and records the acceptance decision, with statuses that never overstate what was verified.

## Requirements

### Requirement: Run screen
The panel SHALL show the current stage, the attempt number with the configured limit, a live preview of the component under test, the attempt tables, the event log as readable events, collapsed until opened, and a stop button.

#### Scenario: Progress events
- **WHEN** the controller emits "build passed" and "focus-reachable failed"
- **THEN** the table of that attempt shows both results and the event log lists both events in order, without showing the agent's full conversation

### Requirement: Stop control
The stop button SHALL be available while a run is active and SHALL show that the run is stopping until the controller confirms.

#### Scenario: Stop pressed
- **WHEN** the user presses stop
- **THEN** the panel shows "stopping" and then "stopped" once the controller reports it

### Requirement: Honest final status
When all checks pass the panel SHALL show "Checks passed, awaiting human acceptance" and SHALL NOT show "published" or "accepted" until the user records that decision.

#### Scenario: Green run
- **WHEN** the run ends with `passed-awaiting-human`
- **THEN** the panel offers "Accept" and "Decline" and shows neither as already chosen

### Requirement: Handoff states
The panel SHALL show a distinct message for `handed-to-human`, `environment-error`, `isolation-violation` and `stopped`, naming the reason.

#### Scenario: Environment error
- **WHEN** the run ends with `environment-error`
- **THEN** the panel states the checker could not run and that this is not a detected defect

#### Scenario: Time limit
- **WHEN** the run ends with `handed-to-human` because its time limit expired
- **THEN** the panel names the time limit and does not state that the attempt limit was reached

### Requirement: Card lists the checks
The panel SHALL show every check the checker will run for the chosen component, each with its id and title as reported by the controller, read-only, on the requirement card (the second step) above "Approve and run", and SHALL NOT show it on the Order screen. It SHALL NOT offer a way to add, remove or reword a check.

#### Scenario: Checks shown
- **WHEN** the card of a `button` run is shown
- **THEN** the panel lists `build`, the button's own checks and the shared checks, each with its title, and none of them is editable

#### Scenario: Not on the order
- **WHEN** the user chooses a component on the Order screen
- **THEN** no check list is shown

#### Scenario: Checks cannot be read
- **WHEN** the controller cannot report the checks of the card's component
- **THEN** the panel shows an error and does not allow approving the card

### Requirement: Order with an instruction
The panel SHALL let the user choose a component from a dropdown of the supported components (preselected when there is one) and enter an optional free-text instruction, without a checker digest, a stack or parameter controls. It SHALL show the card (component and instruction), allow changing the instruction, show the checker digest and its source read-only once the run exists, and offer "Approve and run" for the shown card version.

#### Scenario: Approve a card
- **WHEN** the user presses "Approve and run" on card version V
- **THEN** the panel sends approval for version V and moves to the run screen

#### Scenario: Edit invalidates approval
- **WHEN** the user changes the instruction of an approved card before the run starts
- **THEN** the panel shows the card as not approved and disables running until it is approved again

#### Scenario: No digest to enter
- **WHEN** the user opens the Order screen
- **THEN** the panel has no checker digest input and a run can be created with a component only

#### Scenario: One free-text field
- **WHEN** the user opens the Order screen
- **THEN** the panel offers exactly one text field, for the instruction, and no text, colour or size control, stack choice or check list

#### Scenario: Digest shown
- **WHEN** a run has been created from the Order screen
- **THEN** the panel shows the checker digest and states that its source is automatic

#### Scenario: Only supported components are offered
- **WHEN** the controller reports `button` as the only supported component
- **THEN** the dropdown contains only "Button" and it is selected

#### Scenario: Components cannot be loaded
- **WHEN** the supported components cannot be read from the controller
- **THEN** the panel shows an error and does not allow creating a run

### Requirement: Instruction is verified by a human
When the card has an instruction, the panel SHALL state on the card and on the result screen that no automated check verifies it. It SHALL ask the person to verify it before accepting only while a decision can be made, and after a decision SHALL mark the instruction with that decision, not as verified. The result screen SHALL show the instruction text and SHALL NOT present it as a passed check.

#### Scenario: Green run with an instruction
- **WHEN** a run with an instruction ends with `passed-awaiting-human`
- **THEN** the result screen shows the instruction, states that it was not checked automatically, asks to verify it before accepting, and offers "Accept" and "Decline"

#### Scenario: Accepted
- **WHEN** the user accepts a run with an instruction
- **THEN** the instruction is marked as accepted by the user, the screen still states that no automated check verified it, and no longer asks to verify it before accepting

#### Scenario: Declined
- **WHEN** the user declines a run with an instruction
- **THEN** the instruction is marked as declined by the user, without stating that the instruction was the reason

#### Scenario: Run without a decision to make
- **WHEN** the result screen shows a run with an instruction that cannot be accepted, such as `handed-to-human` or `stopped`
- **THEN** it states that no automated check verified the instruction and does not mention accepting it

#### Scenario: Not counted as a check
- **WHEN** the checks table is shown for that run
- **THEN** it has no row for the instruction and the passed count does not include it

#### Scenario: No instruction
- **WHEN** the card has no instruction
- **THEN** neither screen mentions verifying one

### Requirement: Active executor is visible
The panel SHALL show the active executor on the order and on the requirement card. When that executor cannot follow an instruction, the panel SHALL say so with how to change it, SHALL NOT let the user enter a new instruction, and SHALL NOT offer to run a card that already has one.

#### Scenario: Order with the stub
- **WHEN** the Order screen is opened while the executor is the stub
- **THEN** it names `stub`, the instruction field is disabled and a run without an instruction can be created

#### Scenario: Stored card with an instruction
- **WHEN** a card with an instruction is opened while the executor is the stub
- **THEN** "Approve and run" is disabled, the reason is shown and the instruction can be removed

#### Scenario: Executor cannot be read
- **WHEN** the panel cannot read the active executor
- **THEN** it shows an error and does not allow creating or running a card

### Requirement: Nothing-changed handoff is explained
When a run was handed to a human because the executor changed nothing, the panel SHALL state that, with the recorded reason, SHALL NOT state that the attempt limit was reached, and SHALL NOT offer "Accept".

#### Scenario: Result of an idle executor
- **WHEN** such a run is opened
- **THEN** the panel states that the executor changed nothing and that no check was run

### Requirement: Component result is shown
For a run that has a component result, the result screen SHALL show the path of its folder and the list of its files.

#### Scenario: Passed run
- **WHEN** the result screen of a run that passed is opened
- **THEN** it shows `runs/<run-id>/component/` and the files in it

#### Scenario: No result
- **WHEN** the run has no component result
- **THEN** no component folder is stated

### Requirement: Result screen content
The panel SHALL show the verdict, the attempt tables, the count of passed, failed and not run checks of the latest attempt, the verified commit SHA, a preview of the built component and links to the evidence. Outside the attempt tables and the code drawer, it SHALL NOT show a source file path or a list of changed files.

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

### Requirement: Pending request is visible
After a person presses a button that sends a request to the controller, the panel SHALL show that it is waiting and SHALL NOT accept a second press until the answer arrives.

#### Scenario: Create run
- **WHEN** the user presses "Create run" and the controller has not answered yet
- **THEN** the button is disabled and shows that the run is being created

### Requirement: Executor cost is shown
The run and result screens SHALL show the recorded cost of each attempt and the total, marked as an estimate, next to the run budget when that budget is greater than zero. A run with a budget of zero SHALL be shown without a budget. A cost that is not known SHALL be shown as unknown and never as zero.

#### Scenario: Reported cost
- **WHEN** two attempts reported $0.10 and $0.20 with a budget of $1
- **THEN** the panel shows both and a total of about $0.30 of $1, marked as an estimate

#### Scenario: Partly unknown
- **WHEN** one attempt reported a cost and another was stopped before reporting
- **THEN** the panel shows the second as unknown and the total as at least the reported amount

#### Scenario: No model
- **WHEN** the executor is the stub
- **THEN** the panel says that no model was called

#### Scenario: No budget to show
- **WHEN** a run has a recorded budget of zero
- **THEN** the cost summary names no budget amount

### Requirement: Reasons are shown only when there are any
Below the attempt tables the panel SHALL list the reason of every check result that has one, naming the check and the attempt. When no result has a reason, it SHALL show no list.

#### Scenario: All checks passed
- **WHEN** no check result of any attempt has a reason
- **THEN** no list of reasons is shown

#### Scenario: A check failed or did not run
- **WHEN** a check failed in attempt 1 and passed in attempt 2
- **THEN** the list shows the attempt 1 reason with the check and the attempt

### Requirement: Progress table
The run and result screens SHALL show one table per started attempt, with a numbered row for the executor start, each file the executor acted on and each check, in the order they first happened, naming the responsible file. All actions on one path SHALL be one row, labelled `edits` if any of them was an edit, else `reads` if any was a read, else `searches`. A step row SHALL appear only once its step has started. Each table SHALL state the attempt's verdict and duration.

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

#### Scenario: File read and edited several times
- **WHEN** the executor reads `src/button/Button.tsx` and then edits it twice
- **THEN** the table has one row for that file, labelled `edits`, at the place of the read

#### Scenario: Same file in two attempts
- **WHEN** both attempts edit `src/button/Button.tsx`
- **THEN** each attempt table has its own row for it

#### Scenario: Action without a path
- **WHEN** an action names no path
- **THEN** it keeps its own row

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
Each attempt table SHALL let the person open the recorded diff of that attempt in the code drawer, stating which attempt it is and that it is compared with the version before it. The diff SHALL be loaded only when opened, shown as plain text with added and removed lines told apart, and SHALL NOT be linked to a single check.

#### Scenario: Open a diff
- **WHEN** the person opens the diff of attempt 2
- **THEN** the drawer shows the recorded diff of attempt 2 against attempt 1, with added and removed lines marked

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
Each attempt table SHALL let the person open that attempt's task, feedback, checker report, checker log and commit SHA in the code drawer, naming the attempt and the file. The files SHALL be shown as plain text. Executor logs SHALL NOT be offered.

#### Scenario: Open a report
- **WHEN** the person opens `report.md` of attempt 1
- **THEN** the drawer shows the text of that report with line numbers, naming attempt 1, and nothing is added below the table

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

### Requirement: Code drawer
Selecting the file of a row SHALL open its code, and selecting a diff or evidence link under a table SHALL open that file, in one drawer, with syntax highlighting and preserved indentation, as text and never as markup. A source file or an evidence file SHALL have line numbers. Opening another file SHALL replace what the drawer shows. The tables SHALL keep updating while it is open.

#### Scenario: Check code
- **WHEN** the person opens the file of the `activate-enter` row
- **THEN** the drawer shows the file of that check only, from its first line, with no lines marked

#### Scenario: Executor start
- **WHEN** the person opens the file of the executor start row
- **THEN** the drawer shows the executor adapter code and offers the task of that attempt

#### Scenario: Edit step
- **WHEN** the person opens the file of an `edits` row of a committed attempt that changed that file
- **THEN** the drawer shows every line of the file as one diff against the previous version, with removed lines marked `-`, added lines marked `+` and unchanged lines unmarked, numbers the lines of the new version, names what it is compared with and brings the first change into view

#### Scenario: Several edits of one file
- **WHEN** the executor edited the file several times in one attempt
- **THEN** the drawer shows all kept changes in that one diff

#### Scenario: Whole file written
- **WHEN** the attempt created the file
- **THEN** every line is marked `+`

#### Scenario: Not yet committed
- **WHEN** the attempt has no commit
- **THEN** its `edits` row names the file and offers no code

#### Scenario: Nothing was kept
- **WHEN** the file was edited but the attempt did not change it
- **THEN** the drawer states that the attempt left the file unchanged and shows no diff

#### Scenario: Not recorded
- **WHEN** the run was recorded without whole files
- **THEN** the drawer says the whole file was not recorded and that the attempt's diff shows the change

#### Scenario: Read step
- **WHEN** a row is `reads` or `searches`
- **THEN** it names the file and offers no code

#### Scenario: Code cannot be read
- **WHEN** the code cannot be loaded
- **THEN** the drawer shows an error and no empty content

#### Scenario: One drawer
- **WHEN** the person closes a check file and opens `checker.log` of an attempt
- **THEN** one drawer shows that log

#### Scenario: Page stays in place
- **WHEN** the person opens the drawer on a wide screen
- **THEN** the drawer lies over the right side of the page, and the content behind it keeps its position and width

#### Scenario: Closing the drawer
- **WHEN** the person closes the drawer or switches from a file diff to another file
- **THEN** the panel stays usable and focus is not lost to an error

### Requirement: Drawer over the page
The code drawer SHALL lie over the page without moving or resizing its content. The page behind it SHALL be dimmed by an overlay, and clicking the overlay SHALL close the drawer.

#### Scenario: Click on the overlay
- **WHEN** the person clicks the dimmed page beside the drawer
- **THEN** the drawer and the overlay are gone and nothing under the click is activated

### Requirement: Executor remark in the drawer
The drawer of an edited file SHALL show the recorded remarks of that file's edits in that attempt as the executor's words, apart from the panel's own notices, as text, in the order of the edits and each distinct remark once.

#### Scenario: Remark recorded
- **WHEN** the person opens a file whose two edits have different remarks
- **THEN** the drawer shows both under `Executor said`, in order

#### Scenario: Shared remark
- **WHEN** several edits of the file have the same remark
- **THEN** it is shown once

#### Scenario: No remark
- **WHEN** no edit of the file has a remark
- **THEN** the drawer shows the diff with no `Executor said` block

#### Scenario: Remarks cannot be read
- **WHEN** a remark cannot be loaded
- **THEN** the drawer says so and still shows the diff

### Requirement: Loader row in the progress table
While the run is active, the latest attempt table SHALL end with one unnumbered row with an activity indicator and the current stage, so that progress is visible between steps.

#### Scenario: Work on the next step
- **WHEN** the run is active and the next step has not been reported yet
- **THEN** the last row of the latest table shows the indicator and says what is working, and earlier tables have no such row

#### Scenario: Run no longer active
- **WHEN** the run ends or is opened after it ended
- **THEN** no table has an indicator row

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

### Requirement: Run time against the limit
While a run is active, the panel SHALL show the time elapsed since its execution started together with the run's time limit, and the elapsed time SHALL grow without a new event and SHALL NOT restart on a reload. A run without a recorded time limit SHALL show neither.

#### Scenario: Active run
- **GIVEN** a run with a time limit of 600 seconds that started 65 seconds ago
- **WHEN** the run screen is opened
- **THEN** it shows a run time of about 1 minute 5 seconds out of 10 minutes

#### Scenario: No recorded limit
- **WHEN** an active run has no recorded time limit
- **THEN** no run time line is shown

### Requirement: Running attempt duration
While an attempt is running, its table SHALL show the time elapsed since the attempt started, growing without a new event. A finished attempt SHALL show its final duration.

#### Scenario: Attempt in progress
- **GIVEN** an active run whose attempt started 65 seconds ago
- **WHEN** the run screen is opened
- **THEN** the attempt shows a duration of about 1 minute 5 seconds that keeps growing

### Requirement: Total run time
The result screen SHALL show the time the run executed, from the start of execution to the status that ended it, not counting the wait for a human decision. A run that never started execution SHALL show none.

#### Scenario: Decision made later
- **GIVEN** a run that executed for 3 seconds and was accepted an hour later
- **WHEN** the result screen is shown
- **THEN** it shows a total run time of 3 seconds

#### Scenario: Never started
- **WHEN** the run was stopped before execution started
- **THEN** no total run time is shown

### Requirement: Seeded defect is labelled
The panel SHALL show a `Seeded defect` label with a statement that the defect was injected on purpose and is not an agent mistake: on the order and card screens while the server is in seeded defect mode, and on the screens of a seeded run. The run history SHALL mark seeded runs.

#### Scenario: Before the start
- **WHEN** the order screen is opened while the server is in seeded defect mode
- **THEN** the label is shown

#### Scenario: Run and result
- **WHEN** a seeded run is opened while it runs or after it ended
- **THEN** the label is shown

#### Scenario: History
- **WHEN** the run history lists a seeded run and an ordinary one
- **THEN** only the seeded one is marked

#### Scenario: Ordinary run
- **WHEN** a run without a seeded defect is opened on a server without the mode
- **THEN** no label is shown
