# Spec Delta

## MODIFIED Requirements

### Requirement: Result screen
The panel SHALL show the verdict, a table of checks with the status `passed`, `failed` or `not-run`, the verified commit SHA, the built component with its source file path and the files the executor changed, and, collapsed under technical details, the full diff and the links to the evidence. Paths under `checker/` SHALL NOT be listed as changed files.

#### Scenario: Not-run is not passed
- **WHEN** a check has status `not-run`
- **THEN** the panel shows it as "not run" and does not count it as passed

#### Scenario: Component shown
- **WHEN** an attempt has a build
- **THEN** the result screen shows the sandboxed preview of that build and the component's source file path (for the button, `src/button/Button.tsx`)

#### Scenario: Changed files listed
- **WHEN** the verified attempt changed two files outside `checker/`
- **THEN** the panel lists both files as changed by the executor, and the full diff is collapsed until the user opens it

#### Scenario: Checker paths are not changes
- **WHEN** the diff of the attempt contains removed files under `checker/` and one changed file `demo/params.ts`
- **THEN** the panel lists only `demo/params.ts` as changed, and the full diff still contains every path

#### Scenario: No changes
- **WHEN** the verified attempt has no changed files outside `checker/`
- **THEN** the panel states that the executor changed no files

#### Scenario: Evidence stays reachable
- **WHEN** the user opens the technical details
- **THEN** the panel shows the full diff and links to `report.md`, `report.json` and `checker.log`

#### Scenario: No build
- **WHEN** the attempt has no verified commit or no build exists
- **THEN** the panel shows no preview and does not state a source file as verified
