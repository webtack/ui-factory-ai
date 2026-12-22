# Design

## Context

Params run through every layer: `checker/components/button/component.json` declares them, `factory/core/registry.ts` validates and resolves them, the controller passes them to the stub (which rewrites `demo/params.ts`) and to the checker (`--params`), and the panel renders controls from the declaration. The free-text `requirements` were removed earlier; this change brings back one free-text field, but only as executor input. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:** one optional instruction, approved with the card, visible to the person who decides; no automated claim about it.

**Non-Goals:** no model that judges the instruction, no per-item human checklist or extra confirmation box (Accept is the confirmation), no planner that turns the text into checks.

## Decisions

- **The instruction lives in the card** (`{ component, instruction? }`), so the existing hash and approval cover it. A side field on the run was rejected: it could change after approval. The text is trimmed; blank means absent.
- **Only the task text carries it.** It goes into its own section of `task.md`, so `ExecutorInput` needs no new field and `params` is dropped from it. The checker gets `--component` only.
- **The instruction is not a check row.** A `not-run` row would have to be faked by the panel or written by a checker that never sees the text. The result screen shows a separate block instead; `report.md` stays about automated checks.
- **Remove all five parameter checks.** `param-text`, `-background`, `-color` and `-size` compare with ordered values and would fail a run that follows an instruction such as "make it red"; `param-contrast` is dropped by the owner's decision. `a11y-scan` stays unchanged, so axe-core still reports the contrast violations it detects.
- **Remove `demo/params.ts`** and `VITE_BUTTON_PARAMS`; `demo/main.tsx` holds the label. `factory/isolation/fixture.ts` stops copying the file. The default colours and size already come from `button.css`.
- **Refuse to start when `hashCard(card) !== approval.cardHash`.** Reading drops old `params`, so without this an old approved run would execute something other than what was approved.
- **Checks move by deleting the list from the order screen.** The card screen already renders it; only headings are renumbered (1 Order, 2 Requirement card, 3 Run, 4 Result).

## Risks / Trade-offs

- [The default stub ignores the instruction, and its run still passes the checks] → the result screen says the instruction was not checked; `docs/` say that `--executor claude` is needed to act on it.
- [Free text goes into a real agent's prompt] → the executor is already isolated, and the checker and its verdict are out of its reach.
- [An instruction can ask for something that fails a check] → the task text says the checks still apply; the run is rejected and ends with a human.
- [Recorded evidence lists old check ids] → regenerate it with `npm run demo` once the change is committed.

## Migration Plan

Old runs stay readable. Old unstarted approved runs with params are refused and recreated. `demo/defect` changes only `src/button/Button.tsx`, so it is unaffected by the demo page edit; verify with `npm run demo`. Rollback is a git revert.
