# Spec Delta

## MODIFIED Requirements

### Requirement: Code drawer
Selecting the file of a row SHALL open its code in a drawer beside the tables, with syntax highlighting and preserved indentation, as text and never as markup. A source file or a task SHALL have line numbers. The tables SHALL keep updating while it is open.

#### Scenario: Check code
- **WHEN** the person opens the file of the `activate-enter` row
- **THEN** the drawer shows the file of that check only, from its first line, with no lines marked

#### Scenario: Executor start
- **WHEN** the person opens the file of the executor start row
- **THEN** the drawer shows the executor adapter code and offers the task of that attempt

#### Scenario: Edit step
- **WHEN** the person opens the file of an edit row
- **THEN** the drawer shows one diff of the requested change, with removed lines marked `-`, added lines marked `+` and unchanged lines unmarked, and states that the attempt's diff shows what was kept

#### Scenario: Whole file written
- **WHEN** the step wrote a whole file
- **THEN** every line is marked `+` and the drawer says the whole file was to be written

#### Scenario: Read step
- **WHEN** a row is a read or a search
- **THEN** it names the file and offers no code

#### Scenario: Code cannot be read
- **WHEN** the code cannot be loaded
- **THEN** the drawer shows an error and no empty content

## ADDED Requirements

### Requirement: Executor remark in the drawer
The drawer of an edit row SHALL show the recorded remark as the executor's words, apart from the fixed notices, as text. The notices SHALL be shown whether or not there is a remark.

#### Scenario: Remark recorded
- **WHEN** the person opens an edit that has a remark
- **THEN** the drawer shows the notice and, under `Executor said`, the remark

#### Scenario: No remark
- **WHEN** the person opens an edit without a remark, for example of an earlier run
- **THEN** the drawer shows the notice and the diff, with no `Executor said` block
