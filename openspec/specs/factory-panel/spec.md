# factory-panel Specification

## Purpose

Defines the web panel through which a person orders a component, supervises a factory run and records the acceptance decision, with statuses that never overstate what was verified.

## Requirements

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

### Requirement: Card lists the checks
The panel SHALL show every check the checker will run for the chosen component, each with its id and title as reported by the controller, read-only, on the requirement card (the second step) above "Approve and run", and SHALL NOT show it on the Order screen. It SHALL NOT offer a way to add, remove or reword a check.

#### Scenario: Checks shown
- **WHEN** the card of a `button` run is shown
- **THEN** the panel lists `build`, the button's own checks and the shared checks, each with its title, and none of them is editable

#### Scenario: Not on the order
- **WHEN** the user chooses a component on the Order screen
- **THEN** no check list is shown

#### Scenario: Checks cannot be read
- **WHEN** the controller cannot report the checks of the card's component
- **THEN** the panel shows an error and does not allow approving the card

### Requirement: Order with an instruction
The panel SHALL let the user choose a component from a dropdown of the supported components (preselected when there is one) and enter an optional free-text instruction, without a checker digest, a stack or parameter controls. It SHALL show the card (component and instruction), allow changing the instruction, show the checker digest and its source read-only once the run exists, and offer "Approve and run" for the shown card version.

#### Scenario: Approve a card
- **WHEN** the user presses "Approve and run" on card version V
- **THEN** the panel sends approval for version V and moves to the run screen

#### Scenario: Edit invalidates approval
- **WHEN** the user changes the instruction of an approved card before the run starts
- **THEN** the panel shows the card as not approved and disables running until it is approved again

#### Scenario: No digest to enter
- **WHEN** the user opens the Order screen
- **THEN** the panel has no checker digest input and a run can be created with a component only

#### Scenario: One free-text field
- **WHEN** the user opens the Order screen
- **THEN** the panel offers exactly one text field, for the instruction, and no text, colour or size control, stack choice or check list

#### Scenario: Digest shown
- **WHEN** a run has been created from the Order screen
- **THEN** the panel shows the checker digest and states that its source is automatic

#### Scenario: Only supported components are offered
- **WHEN** the controller reports `button` as the only supported component
- **THEN** the dropdown contains only "Button" and it is selected

#### Scenario: Components cannot be loaded
- **WHEN** the supported components cannot be read from the controller
- **THEN** the panel shows an error and does not allow creating a run

### Requirement: Instruction is verified by a human
When the card has an instruction, the panel SHALL state on the card and on the result screen that no automated check verifies it. It SHALL ask the person to verify it before accepting only while a decision can be made, and after a decision SHALL mark the instruction with that decision, not as verified. The result screen SHALL show the instruction text and SHALL NOT present it as a passed check.

#### Scenario: Green run with an instruction
- **WHEN** a run with an instruction ends with `passed-awaiting-human`
- **THEN** the result screen shows the instruction, states that it was not checked automatically, asks to verify it before accepting, and offers "Accept" and "Decline"

#### Scenario: Accepted
- **WHEN** the user accepts a run with an instruction
- **THEN** the instruction is marked as accepted by the user, the screen still states that no automated check verified it, and no longer asks to verify it before accepting

#### Scenario: Declined
- **WHEN** the user declines a run with an instruction
- **THEN** the instruction is marked as declined by the user, without stating that the instruction was the reason

#### Scenario: Run without a decision to make
- **WHEN** the result screen shows a run with an instruction that cannot be accepted, such as `handed-to-human` or `stopped`
- **THEN** it states that no automated check verified the instruction and does not mention accepting it

#### Scenario: Not counted as a check
- **WHEN** the checks table is shown for that run
- **THEN** it has no row for the instruction and the passed count does not include it

#### Scenario: No instruction
- **WHEN** the card has no instruction
- **THEN** neither screen mentions verifying one

### Requirement: Active executor is visible
The panel SHALL show the active executor on the order and on the requirement card. When that executor cannot follow an instruction, the panel SHALL say so with how to change it, SHALL NOT let the user enter a new instruction, and SHALL NOT offer to run a card that already has one.

#### Scenario: Order with the stub
- **WHEN** the Order screen is opened while the executor is the stub
- **THEN** it names `stub`, the instruction field is disabled and a run without an instruction can be created

#### Scenario: Stored card with an instruction
- **WHEN** a card with an instruction is opened while the executor is the stub
- **THEN** "Approve and run" is disabled, the reason is shown and the instruction can be removed

#### Scenario: Executor cannot be read
- **WHEN** the panel cannot read the active executor
- **THEN** it shows an error and does not allow creating or running a card

### Requirement: Nothing-changed handoff is explained
When a run was handed to a human because the executor changed nothing, the panel SHALL state that, with the recorded reason, SHALL NOT state that the attempt limit was reached, and SHALL NOT offer "Accept".

#### Scenario: Result of an idle executor
- **WHEN** such a run is opened
- **THEN** the panel states that the executor changed nothing and that no check was run

### Requirement: Component result is shown
For a run that has a component result, the result screen SHALL show the path of its folder and the list of its files.

#### Scenario: Passed run
- **WHEN** the result screen of a run that passed is opened
- **THEN** it shows `runs/<run-id>/component/` and the files in it

#### Scenario: No result
- **WHEN** the run has no component result
- **THEN** no component folder is stated

### Requirement: Result screen content
The panel SHALL show the verdict, a table of checks with the status `passed`, `failed` or `not-run`, the verified commit SHA, a preview of the built component and links to the evidence. It SHALL NOT show a source file path, a list of changed files or a diff.

#### Scenario: Not-run is not passed
- **WHEN** a check has status `not-run`
- **THEN** the panel shows it as "not run" and does not count it as passed

#### Scenario: Component shown
- **WHEN** an attempt has a build
- **THEN** the result screen shows the sandboxed preview of that build

#### Scenario: Evidence reachable
- **WHEN** the result screen of a run with a verified commit is open
- **THEN** it offers links to `report.md`, `report.json` and `checker.log`

#### Scenario: No change listing
- **WHEN** the verified attempt changed files of the component
- **THEN** the screen shows neither a list of changed files nor a diff

#### Scenario: No build
- **WHEN** the attempt has no verified commit or no build exists
- **THEN** the panel shows no preview and says that there is none

### Requirement: Working state is visible
While a run is active the panel SHALL show which stage it is in, an activity indicator and the time elapsed in that stage. The elapsed time SHALL NOT limit the run.

#### Scenario: Executor is working
- **WHEN** the executor is running and has emitted no event for a while
- **THEN** the run screen shows the executor stage, the indicator and a growing elapsed time

#### Scenario: Activity listed
- **WHEN** the controller reports that the executor edits `src/button/button.css`
- **THEN** the progress list names that action and file

#### Scenario: Reload during a run
- **WHEN** the page is reloaded while a stage is running
- **THEN** the elapsed time counts from the start of the stage, not from the reload

#### Scenario: Run ended
- **WHEN** the run is no longer active
- **THEN** no activity indicator or running timer is shown

### Requirement: Pending request is visible
After a person presses a button that sends a request to the controller, the panel SHALL show that it is waiting and SHALL NOT accept a second press until the answer arrives.

#### Scenario: Create run
- **WHEN** the user presses "Create run" and the controller has not answered yet
- **THEN** the button is disabled and shows that the run is being created

### Requirement: Executor cost is shown
The run and result screens SHALL show the recorded cost of each attempt and the total, marked as an estimate, next to the run budget when that budget is greater than zero. A run with a budget of zero SHALL be shown without a budget. A cost that is not known SHALL be shown as unknown and never as zero.

#### Scenario: Reported cost
- **WHEN** two attempts reported $0.10 and $0.20 with a budget of $1
- **THEN** the panel shows both and a total of about $0.30 of $1, marked as an estimate

#### Scenario: Partly unknown
- **WHEN** one attempt reported a cost and another was stopped before reporting
- **THEN** the panel shows the second as unknown and the total as at least the reported amount

#### Scenario: No model
- **WHEN** the executor is the stub
- **THEN** the panel says that no model was called

#### Scenario: No budget to show
- **WHEN** a run has a recorded budget of zero
- **THEN** the cost summary names no budget amount

### Requirement: Reasons are shown only when there are any
The checks table SHALL show the "Reason" column when at least one check in it has a reason, and SHALL NOT show the column when none has one.

#### Scenario: All checks passed
- **WHEN** no check in the table has a reason
- **THEN** the table has only the "Check" and "Status" columns

#### Scenario: A check failed or did not run
- **WHEN** at least one check has a reason
- **THEN** the table has the "Reason" column and shows each reason next to its check
