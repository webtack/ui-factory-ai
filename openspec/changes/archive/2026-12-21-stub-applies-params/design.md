## Context

The task text lists the ordered parameters, but the stub (default executor) does not read it and changes nothing, so the demo keeps its defaults. The checker is correct to fail: nothing applied the order. A real executor applies params by editing the page. The stub is the only executor that cannot, which makes the default `run` and the panel unusable for any non-default card.

The demo reads its params from `demo/params.ts` (`DEFAULT_PARAMS`, optionally overridden by `VITE_BUTTON_PARAMS` at build time). The checker builds the workspace with plain `npm run build` and sets no environment variable.

## Goals / Non-Goals

**Goals:**
- A stub run for a card with params passes the parameter checks on the first attempt.
- The checker and its snapshot do not change; independence of the verdict is kept.
- Existing stub-based tests and the seeded defect demo keep working.

**Non-Goals:**
- Changing the `claude` executor or its prompt.
- Making the controller or checker inject params into the build.
- Showing in the panel that a run used the stub.

## Decisions

**1. The stub rewrites `DEFAULT_PARAMS` in `demo/params.ts`.** This is a tracked source file, so the change lands in the attempt commit and in `diff.patch`, exactly like an edit by a real executor. Alternative: write `.env.production` with `VITE_BUTTON_PARAMS`. Rejected: `.env.*` is git-ignored, so it would not be part of the attempt commit and the evidence would not show what the executor did.

**2. The controller resolves the params, the executor receives them.** `ExecutorInput.params` holds `{ text, background, color, size }` with palette ids resolved to the declared CSS values (`#b00020`) and the size id kept, which is the shape `readDemoParams` takes. The controller already holds the component declaration (it renders the task text with `describeParams`), so no second source of palette values exists. Alternative: the stub parses `task.md`. Rejected: the text is for people and its wording may change.

**3. The checker keeps building without `VITE_BUTTON_PARAMS`.** Passing the order into the checker's build would make the `param-*` checks compare the order with itself and could never catch an executor that ignores it. This keeps the rule that the executor produces the result and the checker verifies it.

**4. Order of stub steps: apply params, then run the script.** A scripted stub (tests, the seeded defect demo) may still overwrite files, so a test can simulate an executor that ignores the order.

**5. A missing file or pattern is an environment error, not a silent skip.** If `DEFAULT_PARAMS` cannot be found in the workspace, the stub returns `spawnError`, so the run becomes `environment-error` instead of passing or failing for a wrong reason. Components other than `button` have no demo params file yet; for them the stub leaves the workspace unchanged.

## Risks / Trade-offs

- [Rewriting a source literal is fragile if `demo/params.ts` is reformatted] → the stub matches on the `DEFAULT_PARAMS` declaration, a unit test pins the format, and decision 5 turns a mismatch into a visible error.
- [A passing stub run could be mistaken for model work] → `executor.log` and the `executor-started` event already name the stub; marking it in the panel is left for a later change.
