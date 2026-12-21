## ADDED Requirements

### Requirement: Checker accepts component params
The checker SHALL accept the params of the component (`--params`, a JSON object) from its caller, never from reading a requirement card. It SHALL end the run as an environment error (exit code 2) with no check reported as passed or failed when the params are not valid JSON or do not match what the component declares (unknown parameter, text outside the allowed length, colour id outside the palette, size not offered).

#### Scenario: Valid params
- **WHEN** the checker runs for `button` with a text, two palette colour ids and a size
- **THEN** it runs the parameter checks with those values

#### Scenario: Invalid params
- **WHEN** the checker runs with a colour id that is not in the palette
- **THEN** it exits with code 2 and reports no check as passed or failed

### Requirement: Parameter checks
When params are given, the checker SHALL fail `param-text` unless the enabled button's accessible name equals the ordered text, `param-background` and `param-color` unless its computed colours equal the ordered ones, and `param-size` unless its computed font size equals the ordered size's. Each check SHALL run independently and report the expected and the actual value on failure.

#### Scenario: Correct button
- **GIVEN** a target whose button has the ordered text and colours
- **WHEN** the checker runs
- **THEN** `param-text`, `param-background`, `param-color` and `param-size` are `passed`

#### Scenario: Wrong size
- **GIVEN** a target whose button has the ordered text and colours but the font size of `normal` while `xl` was ordered
- **WHEN** the checker runs
- **THEN** `param-size` is `failed` with the expected and the actual font size and the other parameter checks are `passed`

#### Scenario: Wrong background
- **GIVEN** a target whose button has the ordered text and text colour but another background
- **WHEN** the checker runs
- **THEN** `param-background` is `failed` with the expected and the actual colour, and the other two are `passed`

#### Scenario: Wrong text
- **GIVEN** a target whose button is labelled "Save" while "Pay" was ordered
- **WHEN** the checker runs
- **THEN** `param-text` is `failed`

### Requirement: Contrast check
When params are given, the checker SHALL fail `param-contrast` when the contrast ratio between the rendered text colour and the rendered background colour of the enabled button is below 4.5:1. The ratio SHALL be computed from the colours the browser actually renders, not from the ordered values. A failure SHALL report the ratio and the threshold. A pair that fails this check SHALL fail the run even if the ordered colours were rendered exactly.

#### Scenario: Readable pair
- **GIVEN** a button rendered with white text on a dark background
- **WHEN** the checker runs
- **THEN** `param-contrast` is `passed`

#### Scenario: Unreadable pair rendered exactly as ordered
- **GIVEN** a button rendered with white text on a yellow background, exactly as ordered
- **WHEN** the checker runs
- **THEN** `param-background` and `param-color` are `passed`, `param-contrast` is `failed` with the ratio and 4.5, and the exit code is 1

### Requirement: Defaults apply without params
For a parameter that is not given, the checker SHALL use the default the component declares and SHALL run the parameter checks against it. The five parameter checks SHALL therefore run on every `button` run.

#### Scenario: No params
- **WHEN** the checker runs for `button` without params
- **THEN** the five parameter checks run against text "Зберегти", a navy background, white text and size `normal`

#### Scenario: Partial params
- **WHEN** the checker runs with a text and a background only
- **THEN** colour and size checks use the declared defaults for the omitted parameters

### Requirement: Report names the params
The checker report SHALL state the params that were checked, and SHALL state that the contrast check covers the rendered colour pair and font size of one button and does not prove full accessibility.

#### Scenario: Params in the report
- **WHEN** the checker finishes with params
- **THEN** `report.json` and `report.md` list the params and the limit statement
