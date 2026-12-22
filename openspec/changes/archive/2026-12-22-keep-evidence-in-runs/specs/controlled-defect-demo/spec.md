# Spec Delta

## ADDED Requirements

### Requirement: Demo summary in the run directory
The demo SHALL write into its run directory a summary that states the defect was seeded and, for each attempt, names the version as defective or corrected with its source SHA, verified SHA, checker command, verdict, failed checks and checker manifest hash. The demo SHALL print the path of the run directory and SHALL NOT write outside the git-ignored run and checker snapshot locations.

#### Scenario: Summary contents
- **WHEN** the demo finishes with both attempts verified
- **THEN** the run directory contains the summary for both attempts next to their reports and isolation records, and the demo prints that directory

#### Scenario: Working tree stays clean
- **WHEN** the demo finishes in a clean checkout
- **THEN** `git status` reports no changes and the demo can be run again without cleanup

## REMOVED Requirements

### Requirement: Evidence bundle
**Reason**: The run directory already holds the records, so the copy in `evidence/` duplicated them.
**Migration**: Read `runs/<run-id>/`, whose path the demo prints.
