# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Reasons are shown only when there are any
The checks table SHALL show the "Reason" column when at least one check in it has a reason, and SHALL NOT show the column when none has one.

#### Scenario: All checks passed
- **WHEN** no check in the table has a reason
- **THEN** the table has only the "Check" and "Status" columns

#### Scenario: A check failed or did not run
- **WHEN** at least one check has a reason
- **THEN** the table has the "Reason" column and shows each reason next to its check
