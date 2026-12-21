# Proposal

## Why

The order screen offers one component, labelled "Save button", and a person cannot say what the button should look like: text and colours can only be buried in free-text requirements, which no code verifies. That contradicts the project's core principle: the checker is code, and the executor's claim "the button is red" is not evidence. A person ordering a button should be able to choose its text and colours as structured parameters that the checker itself verifies, including whether the chosen colours stay readable and the chosen size is really rendered.

## What Changes

- The component is named **"Button"** in the dropdown (the id stays `button`); it is no longer "Save button".
- A component declares **parameters** in the checker (`component.json`): for `button` a free text (the label), a **background colour** and a **text colour**, both chosen from a small fixed **palette** (four colours) that lives in the checker, and a **size** (`small`, `normal` or `xl`).
- The requirement card gets an optional `params` object. Every parameter has a **default** declared in the checker (text "Зберегти", navy background, white text, size `normal`); a card without `params`, or without some parameter, gets the defaults, so the effective params always exist. Params are part of the card version hash, so approval covers them. A card whose params are outside what the component declares (unknown colour id or size, or empty or over-long text) is rejected everywhere a card is accepted.
- The task text given to the executor states the parameters, with the palette ids resolved to concrete colour values.
- The controller passes the approved params to the checker (`--params`), the same way it passes the component id: the checker never reads the card.
- New browser checks for `button`: the accessible name equals the text, the computed background colour and text colour equal the chosen ones, the computed font size matches the chosen size, and the contrast of the rendered pair meets WCAG 4.5:1. They always run, against the ordered params or the defaults.
- The order screen shows a text input, two palette pickers and a size choice, pre-filled with the defaults, when the chosen component declares parameters, and warns (without blocking) when the chosen pair has low contrast. The checker stays the authority.
- The demo page renders the button with the ordered params; its `data-testid` contract is unchanged.

## Capabilities

### New Capabilities

None. All behaviour belongs to existing capabilities.

### Modified Capabilities

- `component-registry`: the label becomes "Button"; a component may declare parameters (text constraints, colour palette); card params are validated against them; the components listing carries the parameter declaration.
- `factory-run-control`: the card carries params that are part of its version hash; the task text states them; the controller passes the approved params to the checker.
- `acceptance-checker`: the checker accepts `--params`, runs the parameter and contrast checks, and the report names the params that were checked.
- `accessible-button`: the demo page renders the button with the ordered text and colours.
- `factory-panel`: the order screen collects the parameters and warns about low contrast; the dropdown shows "Button".

## Impact

- Code: `checker/components/button/` (`component.json`, `checks.mjs`, fixtures, tests), `checker/lib/` (args, report, params handling, contrast), `factory/core/card.ts`, `factory/core/registry.ts`, `factory/core/checker.ts`, `factory/api.ts`, `factory/planner.ts` (task and planner prompt), `panel/src/OrderScreen.tsx`, `panel/src/api.ts`, `demo/main.tsx`, `src/button/button.css`.
- Files of the checker are covered by the integrity manifest and the approved digest; changing them regenerates the manifest and the committed isolation material.
- Docs: `docs/button.md`, `docs/checker.md`, `docs/factory.md`, `docs/panel.md`, `docs/README.md`, and the label in `docs/submission-checklist.md` / `factory-assessment.md` where "Save button" is mentioned.
- Out of scope: renaming the `save-*` test ids, other parameters (icon, variants, padding, shape), custom colours outside the palette, other components.
