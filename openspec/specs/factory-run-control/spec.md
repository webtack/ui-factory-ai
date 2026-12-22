# factory-run-control Specification

## Purpose

Defines how a factory run is created, approved, executed, limited, verified and handed to a human, so that no result is accepted on the executor's word alone.

## Requirements

### Requirement: Approval gate
The system SHALL start execution only after a human approves a specific version of the requirement card, and any change to the card SHALL invalidate an earlier approval.

#### Scenario: Edit after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the card's instruction is changed
- **THEN** the run returns to `awaiting-approval` and execution does not start until the new version is approved

### Requirement: Clean pinned start
The system SHALL refuse to start a run when the working tree has uncommitted changes outside `evidence/` and SHALL record the base commit SHA at start.

#### Scenario: Dirty tree
- **WHEN** a run is requested with uncommitted changes outside `evidence/`
- **THEN** the run is rejected with an explanation and no executor is started

#### Scenario: Re-recorded evidence
- **WHEN** a run is requested and the only uncommitted changes are under `evidence/`
- **THEN** the run is not rejected for an unclean tree

### Requirement: Attempt limit
The system SHALL allow the initial attempt plus at most two fix attempts after a failed check, and SHALL then end the run as `handed-to-human`.

#### Scenario: Third failure
- **GIVEN** the initial attempt and two fix attempts have each failed a check
- **WHEN** the last report is rejected
- **THEN** the run status is `handed-to-human` and no further attempt starts

### Requirement: Budget limit
The system SHALL refuse to start a run with the `claude` executor unless a budget limit greater than zero is configured. The `stub` executor calls no model: it SHALL NOT require a budget, SHALL ignore a supplied one and SHALL record the run budget as zero. A run SHALL be bounded by the attempt limit, the time limit and, with `claude`, the budget.

#### Scenario: No budget
- **WHEN** a run with the `claude` executor is started without a configured budget
- **THEN** it is refused

#### Scenario: Stub without a budget
- **WHEN** the factory is started without naming an executor and without a budget
- **THEN** it is not refused, the `stub` executor is used and the run records a budget of zero

#### Scenario: Budget given to the stub
- **WHEN** the factory is started with the `stub` executor and any budget value, valid or not
- **THEN** the value is ignored and the run records a budget of zero

#### Scenario: Budget shared across attempts
- **GIVEN** a `claude` run budget and a maximum number of attempts
- **WHEN** an attempt starts
- **THEN** the executor receives an equal share of the run budget, so that the shares of all attempts sum to at most the run budget

### Requirement: Stop
When a human stops a run, the system SHALL terminate running processes and SHALL NOT start any later stage.

#### Scenario: Stop during execution
- **WHEN** the owner presses stop while the executor runs
- **THEN** the executor process ends, the status becomes `stopped`, and the checker does not run

### Requirement: Rejection feedback
After a failed check the system SHALL give the executor the failed report for the next attempt and SHALL NOT give it the checker's source or snapshot.

#### Scenario: Second attempt input
- **WHEN** attempt 2 starts after a rejection
- **THEN** the executor input contains the failing check ids and reasons and no checker files

### Requirement: Environment errors
A checker environment error SHALL be recorded as `environment-error`, SHALL NOT be counted as a fix attempt or as detection of a defect, and SHALL hand the run to a human.

#### Scenario: Checker cannot start
- **WHEN** the checker exits with code 2
- **THEN** the run records `environment-error` and hands off to a human

### Requirement: Executor failures
An executor that cannot be started SHALL end the run as `environment-error` without counting an attempt. An executor that starts and exits with a non-zero code SHALL NOT decide the outcome: its workspace SHALL still be committed and, unless the card has an instruction and nothing was changed, verified by the checker.

#### Scenario: Executable missing
- **WHEN** the executor executable does not exist
- **THEN** the run records `environment-error`, no checker runs and no attempt is counted as a failed check

#### Scenario: Executor exits non-zero
- **WHEN** the executor exits with a non-zero code after changing the component
- **THEN** the exit code is logged and the attempt is committed and checked as usual

### Requirement: Acceptance is a human decision
When all checks pass the run status SHALL be `passed-awaiting-human`, and the system SHALL record acceptance or decline only on an explicit human action. The system SHALL NOT merge, publish or release.

#### Scenario: Checks pass
- **WHEN** the checker exits with code 0
- **THEN** the status is `passed-awaiting-human` and the run is not marked accepted

### Requirement: Task text lists the checks
The task text given to the executor SHALL state the component, the instruction of the approved card when there is one, and the id and title of every check the checker will run for that component, taken from the checker the run is pinned to. It SHALL state that the listed checks apply whatever the instruction says.

#### Scenario: Task lists checks
- **WHEN** the task text is produced for a `button` run
- **THEN** it names `build`, the button's own checks and the shared checks, each with its id and title

#### Scenario: Task states the instruction
- **GIVEN** an approved card with the instruction "Label it Pay and make it red"
- **WHEN** the task text is produced
- **THEN** it contains that instruction unchanged

#### Scenario: Same checks as the checker runs
- **WHEN** the checker runs for that attempt
- **THEN** the check ids it reports are exactly the ids listed in the task text

### Requirement: Cards stored before this change stay readable
A stored run whose card has fields that no longer exist (title, requirements, notes, params) SHALL be read without error, those fields SHALL be ignored, and its recorded card hash and approval SHALL be kept as they are.

#### Scenario: Old run opened
- **GIVEN** a stored run whose card has `params`
- **WHEN** the run is read through the API
- **THEN** it is returned without them and with the recorded hash and approval unchanged

### Requirement: Local control API
The system SHALL expose a local HTTP API bound to the loopback interface for creating a run from a component and an optional instruction, reading the card, approving a card version, stopping, deciding, reading status and results, and streaming events.

#### Scenario: Loopback only
- **WHEN** the service starts with default configuration
- **THEN** it listens on 127.0.0.1 only

#### Scenario: Create from component and instruction
- **WHEN** a client creates a run with a component and, optionally, an instruction
- **THEN** a run in `draft` exists whose card is that component with that instruction

#### Scenario: Params rejected
- **WHEN** a client sends `params`
- **THEN** the request is rejected with a message naming `params` and no run is created

### Requirement: Executor command contract
The system SHALL invoke the executor through a configurable command contract (workspace path, task text, previous report in; changed workspace out) so that a real agent or a stub can be used interchangeably. The instruction of the approved card SHALL reach the executor as part of the task text.

#### Scenario: Stub executor
- **WHEN** the configured executor is the stub
- **THEN** a run completes through the same states without calling any model

#### Scenario: Stub does not follow the instruction
- **WHEN** a run with the default stub is requested for a card with an instruction
- **THEN** it is refused and no executor is started

### Requirement: Card is a component and an instruction
A requirement card SHALL consist of the component id and an optional free-text instruction of at most 2000 characters, and SHALL NOT carry other fields. A blank instruction SHALL be treated as absent. The system SHALL create the card without any language model. A card with another field or a longer instruction SHALL be rejected, naming the field.

#### Scenario: Card from an order
- **WHEN** a run is created for `button` with the instruction "Label it Pay"
- **THEN** its card is `button` with exactly that instruction

#### Scenario: Blank instruction
- **WHEN** a run is created with an instruction of spaces only
- **THEN** its card has no instruction

#### Scenario: Too long
- **WHEN** a card with an instruction of 2001 characters is submitted
- **THEN** it is rejected with a message naming `instruction` and no run is created

#### Scenario: Unknown field rejected
- **WHEN** a card with `requirements` or `params` is sent to the API or the CLI
- **THEN** it is rejected with a message naming the field and no run is created

### Requirement: Checker does not receive the instruction
The system SHALL NOT pass the instruction to the checker, and the instruction SHALL NOT change which checks run or how the verdict is decided.

#### Scenario: Instruction contradicts a check
- **GIVEN** an instruction that asks to remove the focus indicator, and an executor that follows it
- **WHEN** the checker runs
- **THEN** `focus-visible` fails as for any other run

### Requirement: Start requires the approved card
The system SHALL refuse to start a run whose card no longer matches its approved version hash.

#### Scenario: Approved before this change
- **GIVEN** a stored approved run whose card had `params`
- **WHEN** it is started
- **THEN** it does not start and the reason says to create and approve a new run

### Requirement: Instruction needs a capable executor
While the configured executor cannot follow an instruction, the system SHALL refuse to create, edit or start a run whose card has one, and SHALL say how to start the factory with an executor that can. A run without an instruction SHALL NOT be affected.

#### Scenario: Order refused
- **WHEN** a run with the instruction "Label it Pay" is requested while the executor is the stub
- **THEN** it is rejected with a message naming the executor and `--executor claude`, and no run is created

#### Scenario: Edit refused
- **WHEN** an instruction is added to the card of a run while the executor is the stub
- **THEN** the edit is rejected and the card and its approval are unchanged

#### Scenario: Start refused
- **GIVEN** an approved run with an instruction, created while another executor was configured
- **WHEN** it is started while the executor is the stub
- **THEN** it does not start and the reason is recorded

#### Scenario: No instruction
- **WHEN** a run without an instruction is created and started with the stub
- **THEN** it runs as before

### Requirement: An unchanged component does not satisfy an instruction
When the card has an instruction and after the executor the component folder has no change against the base commit other than its `README.md`, the system SHALL NOT run the checker or start another attempt, and SHALL end the run as `handed-to-human` with a reason that states that nothing was changed and the executor's exit code.

#### Scenario: Executor failed to do anything
- **GIVEN** an approved card with an instruction
- **WHEN** the executor exits with code 1 and changes no file
- **THEN** the status is `handed-to-human`, no check is reported as passed and the reason names exit code 1

#### Scenario: Executor exits successfully without changes
- **GIVEN** an approved card with an instruction
- **WHEN** the executor exits with code 0 and changes no file
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: Only a README
- **GIVEN** an approved card with an instruction
- **WHEN** the executor writes only the component's `README.md`
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: Only the stand changed
- **GIVEN** an approved card with an instruction
- **WHEN** the executor changes files only outside the component folder
- **THEN** the status is `handed-to-human` and the checker did not run

#### Scenario: No instruction
- **GIVEN** a card without an instruction
- **WHEN** the executor changes no file
- **THEN** the checker verifies the base commit as before

### Requirement: Active executor is reported
The local API SHALL report the name of the configured executor and whether it can follow an instruction.

#### Scenario: Default configuration
- **WHEN** a client asks for the executor of a service started with default configuration
- **THEN** it is told `stub` and that it cannot follow an instruction

### Requirement: The component is described
The task text SHALL ask the executor to write `README.md` in the component folder, describing the component, its usage with an example and its states. The README SHALL NOT be a check and SHALL NOT change the verdict.

#### Scenario: Task asks for a README
- **WHEN** the task text is produced for a `button` run
- **THEN** it asks for `src/button/README.md`

#### Scenario: No README
- **WHEN** the executor writes no README and all checks pass
- **THEN** the status is `passed-awaiting-human`

### Requirement: Executor activity is reported
While an executor that reports its actions is running, the system SHALL append an event for each file it reads, searches or edits, with the attempt, the action and the path relative to the workspace. The event SHALL NOT contain the agent's messages or any file content.

#### Scenario: Edit reported
- **WHEN** the executor edits `src/button/button.css`
- **THEN** an event with the edit action and that path is in the log before the executor finishes

#### Scenario: Path outside the workspace
- **WHEN** the executor names a path outside the workspace
- **THEN** the event carries the action without the path

#### Scenario: Unreadable output
- **WHEN** a part of the executor's output cannot be understood
- **THEN** it produces no event and the attempt continues

### Requirement: Demo record is readable
The local API SHALL serve the run recorded in `evidence/` of the project read-only: its record, results, events, summary and the same attempt evidence files it serves for a run. It SHALL NOT serve executor logs from it and SHALL NOT change it.

#### Scenario: Record read
- **WHEN** a client reads the demo record
- **THEN** it receives the recorded status, attempts, check reports and events

#### Scenario: Executor log
- **WHEN** a client asks for `executor.log` of the record
- **THEN** the request is refused

#### Scenario: No record
- **WHEN** `evidence/` holds no run record
- **THEN** the API answers that there is none

#### Scenario: Read only
- **WHEN** a client sends a decision or a start for the demo record
- **THEN** the request is refused and the files are unchanged

### Requirement: Check progress is logged as it happens
The system SHALL append an event when the checker starts a check and when it reports its result, while the checker is still running. After the checker ends, the latest result event of every reported check SHALL match the report.

#### Scenario: Live results
- **WHEN** `build` has passed and a browser check is running
- **THEN** the event log already holds the `build` result and the start of that check

#### Scenario: Report differs
- **WHEN** a check reported `passed` as progress and the final report says `not-run`
- **THEN** a later event records `not-run`

#### Scenario: Stopped
- **WHEN** the run is stopped while a check is running
- **THEN** no result is logged for that check

### Requirement: Run list
The controller's local API SHALL list every run in the runs directory, each with its id, status, component, instruction when the card has one, creation time, number of attempts, card hash and whether this server is currently executing it. Listing SHALL NOT change any run.

#### Scenario: Runs listed
- **WHEN** the list is requested and the runs directory holds two runs
- **THEN** both are returned with their status, component, creation time and number of attempts

#### Scenario: Run in progress
- **WHEN** the list is requested while this server executes run R
- **THEN** only R is reported as being executed

#### Scenario: Unreadable record
- **WHEN** the record of one run cannot be read
- **THEN** the list still succeeds, that run is returned with its id and marked unreadable, and the other runs are returned in full

#### Scenario: No runs
- **WHEN** the runs directory is empty or does not exist
- **THEN** the list is empty

### Requirement: Run time limit
The system SHALL limit the wall-clock time of one run, counted from the start of execution and covering all attempts. The limit SHALL be configurable, SHALL be 10 minutes by default, SHALL be greater than zero and SHALL be recorded with the run's limits. Time spent before the start or waiting for the human decision SHALL NOT count.

#### Scenario: Default
- **WHEN** a run is created with default configuration
- **THEN** it records a time limit of 600 seconds

#### Scenario: Invalid value
- **WHEN** the factory is started with a time limit of zero or less
- **THEN** it is refused with a message naming the setting

#### Scenario: Waiting for a decision
- **GIVEN** a run in `passed-awaiting-human`
- **WHEN** the time limit would have passed since its start
- **THEN** the status stays `passed-awaiting-human`

### Requirement: Time limit hands the run to a human
When the time limit expires during execution, the system SHALL end the running processes, SHALL NOT start a later stage or attempt, and SHALL end the run as `handed-to-human` with a reason that names the limit. Such a run SHALL NOT be reported as passed. A stop by a human before expiry and an isolation violation SHALL take precedence.

#### Scenario: Hanging executor
- **GIVEN** a run whose executor never finishes
- **WHEN** the time limit expires
- **THEN** the executor process ends, the checker does not run and the status is `handed-to-human` with the limit in the reason

#### Scenario: Hanging check
- **WHEN** the time limit expires while the checker runs
- **THEN** the checker process ends, no further check result is logged and no further attempt starts

#### Scenario: Stopped first
- **WHEN** a human stops the run before the limit expires
- **THEN** the status is `stopped`

### Requirement: Seeded defect mode
When the factory is started in seeded defect mode, every attempt of a run SHALL receive the defective version of the component from the branch `demo/defect` and no fix. The checker, the limits and the status rules SHALL be those of any other run.

#### Scenario: All attempts rejected
- **GIVEN** the factory started with `--seed-defect` and default limits
- **WHEN** an approved run is started
- **THEN** three attempts fail with `focus-reachable` reported `failed` and the status is `handed-to-human`

#### Scenario: Mode not requested
- **WHEN** the factory is started without `--seed-defect`
- **THEN** no defect is injected

### Requirement: Seeded defect mode preconditions
The system SHALL refuse to start `run` or `serve` in seeded defect mode with an executor other than `stub`, or when the defective version is not available, and SHALL say why.

#### Scenario: Real executor
- **WHEN** the factory is started with `--seed-defect` and the `claude` executor
- **THEN** it exits with code 2, naming both options, and no executor is called

#### Scenario: Branch missing
- **WHEN** the factory is started with `--seed-defect` in a checkout without `demo/defect`
- **THEN** it exits with code 2, naming the branch, and no run is created

### Requirement: A seeded run is recorded
A run executed in seeded defect mode SHALL record that the defect was seeded, with the source ref and commit SHA. The command line output and the reported executor setup SHALL state the mode.

#### Scenario: Record
- **WHEN** a seeded run has started
- **THEN** its record names `demo/defect` and its SHA, also after the factory is restarted without the flag

#### Scenario: Ordinary run
- **WHEN** a run is executed without the mode
- **THEN** its record states no seeded defect
