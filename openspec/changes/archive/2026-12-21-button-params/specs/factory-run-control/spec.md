## ADDED Requirements

### Requirement: Card carries component params
A requirement card MAY carry `params`, the values chosen for the parameters its component declares. The params SHALL be part of the card version, so that a human approves them together with the rest of the card and any change to them voids an earlier approval.

#### Scenario: Edit params after approval
- **GIVEN** a card version approved by the owner
- **WHEN** the owner changes the background colour in `params`
- **THEN** the run returns to `awaiting-approval` and execution does not start until the new version is approved

### Requirement: Params reach the executor and the checker from the approved card
The task text given to the executor SHALL state the effective params (the approved params with the defaults for any omitted parameter), with each palette colour and each size given as its concrete value as well as its name. The controller SHALL pass the approved params to the checker as an argument, as it does the component id; the checker SHALL NOT read the card, and the executor SHALL NOT be able to change what is passed to the checker.

#### Scenario: Task states params
- **GIVEN** an approved card with text "Pay", background `navy`, colour `white` and size `xl`
- **WHEN** the task text is produced
- **THEN** it states the text "Pay", both colours by name and value, and the size `xl` with its font size

#### Scenario: Checker receives the approved params
- **WHEN** the checker is started for a run whose approved card has params
- **THEN** it receives exactly those params and the executor workspace has no influence on them

#### Scenario: Card without params
- **WHEN** the checker is started for a run whose approved card has no params
- **THEN** it receives no params and applies the defaults it declares itself

#### Scenario: Task states defaults
- **GIVEN** an approved card without params
- **WHEN** the task text is produced
- **THEN** it states the default text, colours and size by name and value
