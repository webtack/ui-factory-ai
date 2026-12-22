# Spec Delta

## MODIFIED Requirements

### Requirement: Code drawer
Selecting the file of a row SHALL open its code in a drawer beside the tables, with syntax highlighting, line numbers and preserved indentation, as text and never as markup. The tables SHALL keep updating while it is open.

#### Scenario: Check code
- **WHEN** the person opens the file of the `activate-enter` row
- **THEN** the drawer shows the file of that check only, from its first line, with no lines marked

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
