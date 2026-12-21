# acceptance-checker Specification

## Purpose

Defines the independent acceptance checker that decides, with code and not with a model's opinion, whether a built button satisfies task UI-01, and how it reports the result.

## Requirements

### Requirement: Single acceptance command
The checker SHALL be run by one command, `npm run check:acceptance`, which exits with 0 when every executed check passes, 1 when at least one check fails, and 2 when the checker itself could not run.

#### Scenario: All checks pass
- **WHEN** the command runs against a correct button
- **THEN** it exits with code 0

#### Scenario: A check fails
- **WHEN** the command runs against a build where one check fails
- **THEN** it exits with code 1

#### Scenario: Environment error
- **WHEN** the browser cannot be launched or the target cannot be served
- **THEN** it exits with code 2 and no check is reported as failed

### Requirement: Keyboard focus check
The checker SHALL fail the `focus-reachable` check when the save button cannot become the active element through `Tab` presses alone.

#### Scenario: Div imitating a button
- **GIVEN** a target where the "button" is a `div` with a click handler and no tabindex
- **WHEN** the checker runs
- **THEN** `focus-reachable` is reported `failed` with a reason stating the element was not reachable by `Tab`
- **AND** the exit code is 1

### Requirement: Visible focus check
The checker SHALL fail `focus-visible` when focusing the button by keyboard produces no visible difference in outline, box shadow or border compared with the unfocused state.

#### Scenario: Outline removed
- **GIVEN** a target whose button has `outline: none` and no replacement style
- **WHEN** the checker runs
- **THEN** `focus-visible` is `failed`

### Requirement: Activation checks
The checker SHALL fail `activate-enter` or `activate-space` unless one keypress changes the counter by exactly one.

#### Scenario: Enter then Space
- **GIVEN** the button is focused and the counter is 0
- **WHEN** the checker presses `Enter` and then `Space`
- **THEN** the counter reads 1 and then 2, and both checks are `passed`

### Requirement: Disabled-state check
The checker SHALL fail `disabled-inert` when a mouse click on the disabled button changes its counter or when the disabled button receives focus through `Tab`.

#### Scenario: Disabled click
- **WHEN** the checker clicks the disabled button
- **THEN** the disabled counter stays 0 and `disabled-inert` is `passed`

### Requirement: Form safety check
The checker SHALL fail `no-form-submit` when activating the button inside a form without an explicit type submits that form.

#### Scenario: Default type in a form
- **WHEN** the checker activates the button rendered inside a form fixture
- **THEN** no submit event occurs and `no-form-submit` is `passed`

### Requirement: Build and automated accessibility checks
The checker SHALL run the target's build as the `build` check and an axe-core scan of the demo page as the `a11y-scan` check, and SHALL fail `a11y-scan` on any violation of impact serious or critical.

#### Scenario: Build failure
- **WHEN** the target's `npm run build` exits non-zero
- **THEN** `build` is `failed` and the browser checks are `not-run`

### Requirement: Visual comparison only with a reference
The checker SHALL report `visual-reference` as `not-run` when no reference image is provided, and SHALL never report it as `passed` in that case.

#### Scenario: No reference
- **WHEN** the command runs without a visual reference
- **THEN** `visual-reference` is `not-run` and does not affect the exit code

### Requirement: Independent check results
A failure in one check SHALL NOT prevent the remaining independent checks from running and being reported.

#### Scenario: Several failures
- **WHEN** both `focus-reachable` and `activate-enter` would fail
- **THEN** the report lists both as `failed`

### Requirement: Report content
The checker SHALL write `report.json` and `report.md` containing the verified commit SHA and whether the working tree was dirty, the exact command, start and end timestamps, each check's id, status and reason, the overall verdict, and a statement of the limits of automated accessibility checking.

#### Scenario: Report after a run
- **WHEN** a run finishes with any exit code
- **THEN** both files exist in the output directory and the verdict matches the exit code

### Requirement: Target is not modified
The checker SHALL NOT modify the source files of the target it verifies.

#### Scenario: Source unchanged
- **WHEN** a run finishes
- **THEN** the target's tracked source files are byte-identical to their state before the run

### Requirement: Checks are selected by component
The checker SHALL accept a component id (`--component`, default `button`) and SHALL run only that component's checks together with the shared checks (`build`, `a11y-scan`, `visual-reference`). The component SHALL come from the caller, never from reading a requirement card. An unknown component, or a component without checks, SHALL end the run as an environment error (exit code 2) with no check reported as passed or failed.

#### Scenario: Default component
- **WHEN** the checker runs without `--component`
- **THEN** it runs the `button` checks and the shared checks

#### Scenario: Unknown component
- **WHEN** the checker runs with `--component modal` and no such component exists
- **THEN** it exits with code 2 and reports no check as passed

#### Scenario: Other components' checks do not run
- **GIVEN** two components exist
- **WHEN** the checker runs for one of them
- **THEN** the report contains no check of the other component

### Requirement: Report names the component
The checker report SHALL state which component was checked.

#### Scenario: Component in the report
- **WHEN** the checker finishes for `button`
- **THEN** `report.json` and `report.md` name `button`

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
