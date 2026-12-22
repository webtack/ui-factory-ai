# Spec Delta

## ADDED Requirements

### Requirement: The remark before an edit is recorded
With each requested edit the system SHALL record the last message the executor wrote before it in the same attempt, when there is one. It SHALL keep the remark apart from the event log and SHALL mark a remark it had to cut.

#### Scenario: Remark before several edits
- **WHEN** the executor writes a message and then makes two edits
- **THEN** both records hold that message

#### Scenario: No message
- **WHEN** the executor edits a file without having written a message, or wrote only blank text
- **THEN** the record holds no remark

#### Scenario: Next attempt
- **WHEN** a fix attempt starts
- **THEN** no remark of an earlier attempt is recorded with its edits
