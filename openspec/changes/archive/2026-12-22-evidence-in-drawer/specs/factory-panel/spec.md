## MODIFIED Requirements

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

### Requirement: Code drawer
Selecting the file of a row SHALL open its code, and selecting a diff or evidence link under a table SHALL open that file, in one drawer that lies over the page without moving or resizing its content, with syntax highlighting and preserved indentation, as text and never as markup. A source file or an evidence file SHALL have line numbers. Opening another file SHALL replace what the drawer shows. The tables SHALL keep updating while it is open.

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
- **WHEN** the drawer shows a check file and the person opens `checker.log` of an attempt
- **THEN** the drawer shows that log instead, and there is one drawer

#### Scenario: Page stays in place
- **WHEN** the person opens the drawer on a wide screen
- **THEN** the drawer lies over the right side of the page, and the content behind it keeps its position and width

#### Scenario: Closing the drawer
- **WHEN** the person closes the drawer or switches from a file diff to another file
- **THEN** the panel stays usable and focus is not lost to an error
