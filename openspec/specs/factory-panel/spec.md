# factory-panel Specification

## Purpose

Defines the web panel through which a person orders a component, supervises a factory run and records the acceptance decision, with statuses that never overstate what was verified.

## Requirements

### Requirement: Order screen
The panel SHALL let the user choose a component from a dropdown of the supported components (preselected when there is one) and set its parameters, without a checker digest, a free-text request or a stack. It SHALL show the card (component and params), allow changing the params, show the checker digest and its source read-only once the run exists, and offer "Approve and run" for the shown card version.

#### Scenario: Approve a card
- **WHEN** the user presses "Approve and run" on card version V
- **THEN** the panel sends approval for version V and moves to the run screen

#### Scenario: Edit invalidates approval
- **WHEN** the user changes a parameter of an approved card before the run starts
- **THEN** the panel shows the card as not approved and disables running until it is approved again

#### Scenario: No digest to enter
- **WHEN** the user opens the Order screen
- **THEN** the panel has no checker digest input and a run can be created with a component and its parameters only

#### Scenario: No free text
- **WHEN** the user opens the Order screen
- **THEN** the panel has no free-text request, no stack choice and no editor for requirement text

#### Scenario: Digest shown
- **WHEN** a run has been created from the Order screen
- **THEN** the panel shows the checker digest and states that its source is automatic

#### Scenario: Only supported components are offered
- **WHEN** the controller reports `button` as the only supported component
- **THEN** the dropdown contains only "Button" and it is selected

#### Scenario: Components cannot be loaded
- **WHEN** the supported components cannot be read from the controller
- **THEN** the panel shows an error and does not allow creating a run

### Requirement: Run screen
The panel SHALL show the current stage, the attempt number with the configured limit, a live preview of the component under test, the check results as readable events, and a stop button.

#### Scenario: Progress events
- **WHEN** the controller emits "build passed" and "focus-reachable failed"
- **THEN** the panel lists both events in order without showing the agent's full conversation

### Requirement: Stop control
The stop button SHALL be available while a run is active and SHALL show that the run is stopping until the controller confirms.

#### Scenario: Stop pressed
- **WHEN** the user presses stop
- **THEN** the panel shows "stopping" and then "stopped" once the controller reports it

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

### Requirement: Honest final status
When all checks pass the panel SHALL show "Checks passed, awaiting human acceptance" and SHALL NOT show "published" or "accepted" until the user records that decision.

#### Scenario: Green run
- **WHEN** the run ends with `passed-awaiting-human`
- **THEN** the panel offers "Accept" and "Decline" and shows neither as already chosen

### Requirement: Handoff states
The panel SHALL show a distinct message for `handed-to-human`, `environment-error`, `isolation-violation` and `stopped`, naming the reason.

#### Scenario: Environment error
- **WHEN** the run ends with `environment-error`
- **THEN** the panel states the checker could not run and that this is not a detected defect

### Requirement: Component parameters on the order
When the chosen component declares parameters, the panel SHALL let the user set them: for `button` a text, a background colour, a text colour and a size, the colours chosen from the palette the controller reports. The controls SHALL be pre-filled with the component's defaults. The chosen params SHALL be part of the card shown for approval.

#### Scenario: Parameters are offered
- **WHEN** `button` is chosen
- **THEN** the panel shows a text field, two colour pickers offering exactly the palette the controller reported, and a size choice offering `small`, `normal` and `xl`

#### Scenario: Params are part of the card
- **WHEN** the user sets text "Pay", a navy background, white text and size `xl` and creates the run
- **THEN** the card shown for approval contains those params

### Requirement: Low-contrast warning
When the chosen background and text colours have a contrast ratio below 4.5:1, the panel SHALL show a warning next to the pickers, SHALL NOT prevent creating or approving the run, and SHALL state that the checker decides whether the pair is acceptable.

#### Scenario: Yellow on white
- **WHEN** the user picks a yellow background and white text
- **THEN** the panel shows a low-contrast warning and the order can still be submitted

#### Scenario: Readable pair
- **WHEN** the user picks a dark background and white text
- **THEN** no warning is shown

### Requirement: Card lists the checks
The panel SHALL show, on the card and read-only, every check the checker will run for the chosen component, each with its id and title, as reported by the controller. The panel SHALL NOT offer a way to add, remove or reword a check.

#### Scenario: Checks shown
- **WHEN** the card of a `button` run is shown
- **THEN** the panel lists `build`, the button's own checks and the shared checks, each with its title, and none of them is editable

#### Scenario: Checks cannot be read
- **WHEN** the controller cannot report the checks of the chosen component
- **THEN** the panel shows an error and does not allow approving the card
