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

### Requirement: Demo summary in the run directory
The demo SHALL write into its run directory a summary that states the defect was seeded and, for each attempt, names the version as defective or corrected with its source SHA, verified SHA, checker command, verdict, failed checks and checker manifest hash. The demo SHALL print the path of the run directory and SHALL NOT write outside the git-ignored run and checker snapshot locations and `evidence/`.

#### Scenario: Summary contents
- **WHEN** the demo finishes with both attempts verified
- **THEN** the run directory contains the summary for both attempts next to their reports and isolation records, and the demo prints that directory

#### Scenario: Working tree stays clean
- **WHEN** the demo finishes in a clean checkout
- **THEN** `git status` reports no changes outside `evidence/`, and the demo can be run again with `--overwrite` without cleanup

### Requirement: Reproducibility from a clean copy
The demo SHALL be reproducible from a fresh clone by documented commands without manual edits.

#### Scenario: Fresh clone
- **WHEN** a reader follows `docs/README.md` on a clean clone
- **THEN** the same two verdicts are produced

### Requirement: Record in a fixed directory
When the demo behaved as specified, it SHALL store its run record, including the summary and excluding preview builds, in `evidence/` at the repository root, replacing its whole previous content. Local absolute paths of the repository, the temporary directory and the home directory SHALL NOT appear in that copy. A demo that did not behave as specified or did not finish SHALL leave `evidence/` unchanged.

#### Scenario: Successful demo
- **WHEN** the demo behaves as specified
- **THEN** `evidence/` holds that run's record with placeholders instead of local paths, and no file of an earlier record remains

#### Scenario: Failed demo
- **WHEN** the demo lists problems or stops with an error
- **THEN** `evidence/` is as it was before

### Requirement: Replacing the record is explicit
When `evidence/` exists, the demo SHALL refuse to start unless `--overwrite` is given. The refusal SHALL name the option.

#### Scenario: Without the option
- **WHEN** `npm run demo` is called and `evidence/` exists
- **THEN** it exits `2`, names `--overwrite`, and creates no run

#### Scenario: With the option
- **WHEN** `npm run demo -- --overwrite` is called and `evidence/` exists
- **THEN** the demo runs and replaces the record on success
