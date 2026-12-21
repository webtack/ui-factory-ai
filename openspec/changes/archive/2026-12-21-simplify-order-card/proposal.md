# Proposal

## Why

The order flow still carries the first design: a free-text request is turned by an LLM planner into prose
"requirements", which a human approves. Since `button-params` and the component registry, the real contract is
different: the component, its parameters and a fixed set of checks written as code. The checker never reads the
prose, so the owner approves criteria that nobody verifies, which makes "approved" look like "verified". The result
screen also carries two items that do not help the reader: a raw unified diff nobody can read, and a
`visual-reference` row that is always `not-run` because no reference image can be supplied.

## What Changes

- **BREAKING** The requirement card becomes `component` and `params`. The `title`, free-text `requirements` and
  `notes` are removed, together with the free-text order, the stack selector (it only added a line to the order
  text), the LLM planner, the "I write the card myself" mode and the card editor fields. The card is shown by the
  component's label.
- The order screen asks for a component and its parameters only. It shows, read-only, the list of checks the checker
  will run for the chosen component (id and title), taken from the registry. The owner approves that card version.
- The components listing returns, for each component, its checks (id and title), so the panel and the task text
  have one source of truth.
- The executor task text is built from the component, the effective params and the list of checks; there are no
  prose requirements.
- The result screen shows the diff of the attempt as a list of changed files with line counts, with the full diff
  collapsed behind it; the `diff.patch` evidence link stays.
- The checker no longer reports `visual-reference`. Visual comparison is documented as not supported (no reference
  image mechanism exists); a check that is not reported is not shown as `not-run`. `not-run` remains for checks
  that could not execute (for example after an environment error).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `factory-panel`: Order screen without free text and prose card, with the read-only list of checks; result screen
  diff as file list; the "not run is not passed" scenario no longer relies on `visual-reference`.
- `factory-run-control`: the card (and its approval) is `component` plus `params`; the API creates a run from a
  component and params; the executor task is rendered from them.
- `component-registry`: the components listing includes each component's checks (id and title); card validation
  covers the new card shape.
- `acceptance-checker`: remove the requirement that reports `visual-reference` as `not-run`; the shared checks no
  longer include it.
- `controlled-defect-demo`: the corrected run no longer lists `visual-reference` as `not-run`.

`run-evidence` is unchanged: it still stores the card with its version hash and the per-attempt `diff.patch`.

## Impact

- Code: `panel/src/OrderScreen.tsx`, `ResultScreen.tsx`, `api.ts`, `fake.ts`; `factory/planner.ts` (removed),
  `factory/core/card.ts`, `factory/api.ts`, `factory/cli.ts`, `factory/core/registry.ts`, `factory/controller.ts`;
  `checker/lib/main.mjs`, `checker/lib/checks.mjs`; `scripts/demo/`.
- Tests and fixtures of the same areas, the panel e2e flow, and recorded demo evidence in `evidence/` (it lists
  `visual-reference`; to be regenerated or noted).
- Docs: `docs/panel.md`, `docs/factory.md`, `docs/checker.md`, `docs/demo.md`, `docs/button.md`,
  `factory-assessment.md`.
- Existing runs in `runs/` store cards with `requirements`; reading them must not crash (to be settled in design).
