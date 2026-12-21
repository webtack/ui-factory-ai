# Tasks

## 1. Checker: parameter declaration and checks

- [x] 1.1 Rename the label to "Button" and add the `params` declaration and the palette to `checker/components/button/component.json` (design decisions 1, 2, 10). Verify: `npm run test:checker` loads the component and the declaration lists `text`, `background`, `color`, `size`, the four-colour palette and the three sizes; comments/JSDoc describe the declaration format.
- [x] 1.2 Add `--params` parsing and validation to `checker/lib/args.mjs` and the component loader (valid JSON, only declared parameters, text length, colour ids in the palette, size offered) and apply the declared default for every omitted parameter; invalid params end the run with exit code 2 and no check passed or failed. Verify: checker self-tests cover valid, malformed, unknown-parameter, empty-text, unknown-size, out-of-palette, partial-params and no-params (defaults) cases; JSDoc with `@example` is present.
- [x] 1.3 Implement `param-text`, `param-background`, `param-color`, `param-size` and `param-contrast` in `checker/components/button/checks.mjs`, with a WCAG contrast helper in `checker/lib/` (design decision 7); they always run, against the defaults when params are absent. Verify: self-tests pass for the existing and new fixtures; comments explain the contrast formula and the 4.5:1 threshold.
- [x] 1.4 Add the fixtures `wrong-background`, `wrong-text`, `wrong-color`, `wrong-size` and `low-contrast` and make `good-button` render the fixture's params (decision 9). Verify: each bad fixture fails exactly the expected check and `good-button` passes all five; yellow-on-white renders exactly as ordered yet fails only `param-contrast`.
- [x] 1.5 Write the params and the contrast limit statement into `report.json` and `report.md`. Verify: a report test shows the params and the limit sentence, and the effective params (defaults for omitted parameters) when `--params` is absent or partial.
- [x] 1.6 Update `docs/checker.md` (the `--params` flag, the five checks, the palette, the sizes, the contrast limit, an example command). Verify: the documented command runs as written against a fixture and its output matches the doc.

## 2. Controller: card params, validation, task text, checker call

- [x] 2.1 Add optional `params` to `CardSchema` in `factory/core/card.ts` (shape only) and include it in the card hash; extend `renderTask` to state the effective params with names and resolved values, defaults included (decisions 3 and 4). Verify: `npm test -- factory/core` shows a changed hash when params change, and the rendered task contains the text, both colours and the size by name and value, and the defaults for a card without params; JSDoc updated.
- [x] 2.2 Extend `factory/core/registry.ts` to read the parameter declaration (through git at `HEAD` and from the snapshot) and add param validation used on card creation, edit and the start-time check (decision 5). Verify: registry tests cover valid params, unknown colour, empty or over-long text, no params and partial params resolving to the defaults, and start refusal on invalid params; error messages name the parameter and the allowed values.
- [x] 2.3 Pass `--params` from the approved card to the checker in `factory/core/checker.ts` and record the params in the run evidence (decision 6). Verify: a controller test with a stub executor shows the checker command carries exactly the approved params and none when the card has none.
- [x] 2.4 Return the parameter declaration in `GET /components` (`factory/api.ts`) and update the planner prompt so a drafted card may contain `params` within the declaration. Verify: `npm test -- factory` covers the API response and a planner output with valid and invalid params.
- [x] 2.5 Update `docs/factory.md` (the card `params` field and the defaults, the component declaration, the example `factory/examples/card.json` with params, the API response). Verify: the example card validates through the documented CLI command.

## 3. Demo page and button styling

- [x] 3.1 Make `demo/main.tsx` render both buttons with the ordered text, colours and size (read from the build's params input) and keep the `data-testid` contract; use the defaults ("Зберегти", navy, white, `normal`) when no params are given. Verify: `npm run build` succeeds and `npm run check:acceptance` passes against the demo for default and for example params; comments updated.
- [x] 3.2 Update `docs/button.md` and `docs/demo.md` (parameters, palette, default label, what the demo shows). Verify: the documented steps reproduce the described page; `src/button/button.css` supports the three sizes through a font-size modifier and its default look equals the declared defaults (navy, white, 16px).

## 4. Panel: parameters on the order screen

- [x] 4.1 Add `params` and the declaration to `panel/src/api.ts` types and the fake client (`fake.ts`). Verify: `npm test -w panel` type-checks and the store tests pass.
- [x] 4.2 Add the text field, the two palette pickers and the size choice to `OrderScreen.tsx` (new order and card review), send `params` with the draft (controls pre-filled with the defaults) and show them in the card; the dropdown shows "Button" (label from the controller). Verify: screen tests cover the options offered (four colours, three sizes), params in the created card, and editing params voiding approval; JSDoc updated.
- [x] 4.3 Add the pure contrast helper and the low-contrast warning that does not block submission (decision 8). Verify: unit tests share the fixture pairs with the checker tests (yellow on white warns, navy on white does not) and a screen test shows the warning with the submit button still enabled.
- [x] 4.4 Update `docs/panel.md` (the parameter controls, the warning and that the checker decides). Verify: the described controls and wording match the rendered screen.
- [x] 4.5 Extend the panel e2e (`npm run test:e2e -w panel`) with an order that sets text and colours and a low-contrast pair. Verify: the e2e passes and shows the warning and the created card's params.

## 5. Isolation material and wording

- [x] 5.1 Regenerate the integrity manifest and isolation material after the checker changes (`npm run isolation:verify`, `npm test -- factory/isolation`) and note in `docs/isolation.md` that the digest changes with the checker. Verify: both commands pass.
- [x] 5.2 Replace "Save button" as the component name where it is user-facing (`docs/README.md`, `docs/submission-checklist.md`, `factory-assessment.md`) and mention the parameters. Verify: `grep -rn "Save button" docs factory-assessment.md` shows only intended historical uses.

## 6. Integration

- [x] 6.1 Run one stub-executor factory run end to end with params (good and low-contrast pairs). Verify: the good pair ends `passed-awaiting-human`, the low-contrast pair ends with `param-contrast` failed and the report shows expected and actual values.
- [x] 6.2 Run the whole suite (`npm test`, `npm run test:checker`, `npm test -w panel`), because the change touches the checker, shared card code and the panel. Verify: everything passes; the final report lists what ran.

## Workflow follow-up

- Archive the change after review; sync the delta specs to the main specs and verify them.
