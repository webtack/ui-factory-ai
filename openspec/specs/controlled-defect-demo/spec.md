# controlled-defect-demo Specification

## Purpose

Defines the repeatable demonstration in which the factory rejects a deliberately defective button for the correct reason and accepts the corrected button using the identical checker.

## Requirements

### Requirement: Controlled defect version
The demo SHALL include a version of the button implemented as a non-focusable element with a mouse click handler, committed with a recorded SHA, that works with the mouse but cannot receive focus through `Tab`.

#### Scenario: Defect works with the mouse
- **WHEN** the defective demo page is opened and the button is clicked with the mouse
- **THEN** the counter increases

### Requirement: Rejection for the right reason
Running the factory on the defective version SHALL end with the checker exiting 1 and `focus-reachable` reported `failed`, and the run record SHALL NOT classify the outcome as an environment error.

#### Scenario: Defect rejected
- **WHEN** the demo runs the checker on the defective SHA
- **THEN** the report lists `focus-reachable` as `failed` with the keyboard-unreachable reason and the run status is `rejected` or `handed-to-human`

### Requirement: Same unchanged checker
The corrected version SHALL be verified by a checker snapshot whose manifest hash equals the one used for the defective version.

#### Scenario: Hash equality
- **WHEN** the two attempt records are compared
- **THEN** their checker manifest hashes are identical

### Requirement: Corrected version accepted by checks
Running the factory on the corrected version SHALL end with the checker exiting 0 and the run status `passed-awaiting-human`.

#### Scenario: Fix passes
- **WHEN** the demo runs the checker on the corrected SHA
- **THEN** every check in the report is `passed` and the report contains no `visual-reference` check

### Requirement: Evidence bundle
The demo SHALL export for both runs the SHA, the exact command, the report files, the isolation record and the manifest hash into `evidence/`, in a layout that names which run is defective and which is corrected.

#### Scenario: Bundle contents
- **WHEN** the demo finishes
- **THEN** `evidence/` contains both runs' artifacts and an index linking each SHA to its verdict

### Requirement: Reproducibility from a clean copy
The demo SHALL be reproducible from a fresh clone by documented commands without manual edits.

#### Scenario: Fresh clone
- **WHEN** a reader follows `docs/demo.md` on a clean clone
- **THEN** the same two verdicts are produced
