## MODIFIED Requirements

### Requirement: Demo summary in the run directory
The demo SHALL write into its run directory a summary that states the defect was seeded and, for each attempt, names the version as defective or corrected with its source SHA, verified SHA, checker command, verdict, failed checks and checker manifest hash. The demo SHALL print the path of the run directory and SHALL NOT write outside the git-ignored run and checker snapshot locations and `evidence/`.

#### Scenario: Summary contents
- **WHEN** the demo finishes with both attempts verified
- **THEN** the run directory contains the summary for both attempts next to their reports and isolation records, and the demo prints that directory

#### Scenario: Working tree stays clean
- **WHEN** the demo finishes in a clean checkout
- **THEN** `git status` reports no changes outside `evidence/`, and the demo can be run again with `--overwrite` without cleanup

## ADDED Requirements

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
