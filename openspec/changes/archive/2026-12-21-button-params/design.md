# Design

## Context

The component list is derived from `checker/components/<id>/component.json` (`id`, `label`) and read by the controller through git at `HEAD` (`factory/core/registry.ts`); the panel fills its dropdown from `GET /components`. A card has `title`, `component`, `requirements[]` and `notes`; its hash is the approved version. The controller starts the checker as `run.mjs --component <id> --target <workspace> --out <dir>`; the checker never reads the card. The checker is exported into a read-only snapshot, covered by an integrity manifest and an approved digest. The executor builds the demo page, whose `data-testid` values are a public contract. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Parameters are structured data, travel in the approved card and are verified by checker code.
- One palette, owned by the checker, serves validation, panel and checks.
- Bad colour pairs are a visible, honest failure, not a hidden or blocked case.

**Non-Goals:**
- Parameters for other components, custom colours or sizes, icons, variants.
- Renaming the `save-*` test ids.
- Proving full accessibility; only the rendered pair of one button is checked.

## Decisions

**1. Parameter declaration lives in `component.json`.** It gains a `params` object: `text` (`maxLength` 40), `background` and `color` (both `"palette": "colors"`), `size` (`"options": "sizes"`), a `palettes.colors` list of `{ id, label, value }` and a `sizes` list of `{ id, label, fontSize }`. Alternative: a separate `palette.json` or constants in the panel. Rejected: a second source can drift, and the executor could influence a copy that lives in the workspace. In the snapshot the palette is read-only and covered by the digest.

**2. Initial palette and sizes.** Four colours are enough for this project (a larger palette adds cases without adding insight): `white #ffffff`, `navy #1d3557`, `red #b00020`, `yellow #ffd60a`. Hex values are chosen so that some pairs pass and some fail on purpose: white on navy, white on red and navy on yellow pass; white on yellow, navy on red and equal colours fail 4.5:1. Sizes are `small` 14px, `normal` 16px and `xl` 24px, given as the computed font size of the button; padding stays in `em` so the button scales with its font.

**3. The card stores palette ids, not hex.** `params: { text, background: "navy", color: "white", size: "xl" }`. The task text resolves ids to `name (#hex)` and sizes to `name (24px)` so the executor knows the exact value. A parameter that is omitted takes its declared default (decision 4). The checker resolves the same ids from its own palette. Alternative: store hex. Rejected: it would allow any colour and need normalisation (`red`, `#f00`, `rgb()`).

**4. `params` is optional on the card and every parameter has a default.** Defaults are declared in `component.json` (`default` per parameter: text "Зберегти", `navy`, `white`, `normal`) and are palette values, so the default pair passes contrast. They are not stored in the card, so existing cards and their hashes stay unchanged. The controller resolves the effective params for the task text; the checker resolves them itself for `--params` (partial or absent), so the five parameter checks always run and no check is ever `not-run` because params are missing. The defaults are covered by the checker digest, and the report lists the effective params so a reader can see which values were checked. Alternative: report `not-run` without params. Rejected by the owner: a card without params should mean the default button, and that default is verifiable. The panel pre-fills the controls with the defaults. `src/button/button.css` changes its primary style to the default (navy, white, 16px) so the demo and the defaults agree.

**5. Validation is shared and layered.** `card.ts` validates shape only (an object of strings). The controller validates against the declaration read at `HEAD` via git on card creation and edit, as it already does for the component id, and again against the pinned snapshot at start. The checker validates `--params` itself, so it is safe when called directly.

**6. The controller passes `--params '<json>'` to the checker**, built from the approved card, next to `--component`. The executor workspace never feeds it. Alternative: let the checker read the card. Rejected: it would break the rule that the component (and now the params) come from the caller.

**7. New checks `param-text`, `param-background`, `param-color`, `param-size`, `param-contrast` live in `checker/components/button/checks.mjs`.** They read the accessible name and `getComputedStyle` of `save-button`, comparing computed `rgb()` with the palette value converted to `rgb()` and the computed `font-size` with the size's font size. Contrast is computed with the WCAG relative-luminance formula from the rendered colours (alpha-composited over the rendered background if a colour has alpha; a translucent background is compared as rendered over white). Threshold 4.5:1 for all sizes, the simplest safe rule: `xl` (24px) would qualify as large text with a 3:1 limit, but one stricter rule keeps the check and its report simple. Alternative: also check the disabled button. Rejected: its look is intentionally different.

**8. Panel warning uses a copy of the contrast formula.** A small pure function in `panel/` computes the ratio from the palette values the API returns; it only warns. The checker stays authoritative; a unit test pins both implementations to the same fixture pairs so they cannot drift silently.

**9. Fixtures for the checker self-tests**: `wrong-background`, `wrong-text`, `wrong-color`, `wrong-size` and `low-contrast` (rendered exactly as ordered), next to the existing ones. `good-button` becomes a button rendered with the fixture's params.

**10. Label becomes "Button"**; the id stays `button`, so run folders, `--component button` and stored cards are unaffected. The checker files change, so the manifest and digest are regenerated.

## Risks / Trade-offs

- [Panel and checker contrast code diverge] → shared fixture pairs in both test suites; the checker decides.
- [Executor ignores the params and passes everything else] → the three `param-*` checks fail with expected and actual values, which feed the next attempt.
- [Executor hard-codes the ordered values in a way that passes the demo but not real use] → accepted; the checker verifies the demo page only, and the report states so.
- [Token limit 40 may cut a legitimate label] → deliberate small limit keeps the layout predictable; changeable in `component.json`.
- [Browser renders colour spaces slightly differently] → compare as exact `rgb()` of sRGB hex values; the palette uses plain hex only.
- [Changing the checker changes the digest of every later run] → expected; documented in `docs/isolation.md`.

## Migration Plan

1. Land checker changes with their self-tests, then regenerate the manifest and the isolation material.
2. Land controller, API and panel changes.
3. Update docs and the submission files that name "Save button".

Rollback: revert the commits; cards without `params` keep working at every step.
