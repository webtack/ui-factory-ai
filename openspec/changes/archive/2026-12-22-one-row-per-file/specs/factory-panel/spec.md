# Spec Delta

## MODIFIED Requirements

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

### Requirement: Code drawer
Selecting the file of a row SHALL open its code in a drawer beside the tables, with syntax highlighting and preserved indentation, as text and never as markup. A source file or a task SHALL have line numbers. The tables SHALL keep updating while it is open.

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

## ADDED Requirements

### Requirement: Loader row in the progress table
While the run is active, the latest attempt table SHALL end with one unnumbered row with an activity indicator and the current stage, so that progress is visible between steps.

#### Scenario: Work on the next step
- **WHEN** the run is active and the next step has not been reported yet
- **THEN** the last row of the latest table shows the indicator and says what is working, and earlier tables have no such row

#### Scenario: Run no longer active
- **WHEN** the run ends or is opened after it ended
- **THEN** no table has an indicator row
