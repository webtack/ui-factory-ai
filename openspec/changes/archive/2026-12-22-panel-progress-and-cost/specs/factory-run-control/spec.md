# Spec Delta

## ADDED Requirements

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
