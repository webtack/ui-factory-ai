## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Drawer over the page
The code drawer SHALL lie over the page without moving or resizing its content. The page behind it SHALL be dimmed by an overlay, and clicking the overlay SHALL close the drawer.

#### Scenario: Click on the overlay
- **WHEN** the person clicks the dimmed page beside the drawer
- **THEN** the drawer and the overlay are gone and nothing under the click is activated
