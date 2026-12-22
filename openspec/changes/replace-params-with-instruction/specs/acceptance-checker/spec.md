# Spec Delta

## ADDED Requirements

### Requirement: No ordered values
The checker SHALL NOT accept component parameters and SHALL NOT verify a particular text, colour or size.

#### Scenario: Params option
- **WHEN** the checker is run with `--params`
- **THEN** it exits with code 2 and reports no check as passed or failed

#### Scenario: Different label and colours
- **GIVEN** an otherwise correct button labelled "Pay" with a readable red background
- **WHEN** the checker runs
- **THEN** every check passes

## REMOVED Requirements

### Requirement: Contrast check
**Reason**: Colours are chosen by free text and verified by a human.
**Migration**: None; the checker has no contrast check of its own.

### Requirement: Checker accepts component params
**Reason**: Components no longer have parameters.
**Migration**: Run the checker without `--params`.

### Requirement: Parameter checks
**Reason**: The ordered values are free text, which a human verifies.
**Migration**: None.

### Requirement: Defaults apply without params
**Reason**: There are no parameters or defaults to verify against.
**Migration**: None.

### Requirement: Report names the params
**Reason**: There are no params to report.
**Migration**: The report's general limits statement remains.
