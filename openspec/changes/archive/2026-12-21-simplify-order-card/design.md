# Design

## Context

See `proposal.md` for the motivation. State today, read from the code:

- `Card` (`factory/core/card.ts`) has `title`, `component`, `requirements[]`, `notes?`, `params?`. The card hash covers all of them.
- `createRun` (`factory/controller.ts`) takes a free-text `order`; unless a card is given, `planCard` asks a language model for the card. The order is stored on the run record (`order`), and the panel appends `Stack: <value>` to it.
- `renderTask` builds the executor task from the title, component, params, `requirements` and `notes`. The Claude executor reads nothing but that task text (`buildPrompt` in `factory/executors/claude.ts`); the stub executor reads only the params.
- The checker never reads the card. Its checks are code in `checker/components/<id>/checks.mjs` plus the shared checks in `checker/lib/checks.mjs`.
- The controller cannot import a checker module (its dependencies belong to the checker). The registry therefore reads `component.json` and, for "has at least one check", the *source* of `checks.mjs` with a regular expression, from a snapshot directory or from `HEAD` through `git show` (`factory/core/registry.ts`). The components endpoint relies on this to work on a dirty tree.
- `build` has no title today; `a11y-scan` and the button checks do.

## Goals / Non-Goals

**Goals:**
- One source of truth for what is verified: the checks in the checker. The card, the panel and the executor task all show that list; none of them restates it in prose.
- Keep the executor informed. It loses the prose requirements, so the check titles must carry the same information.
- Keep old stored runs readable.

**Non-Goals:**
- Reference-image comparison (removed, not implemented).
- Any change to what the checks verify, to the params, or to the isolation model.
- A new executor input channel for free text. If one is wanted later it is a separate change that marks the text as unverified.

## Decisions

### 1. The card is `component` + `params`; no title, no stack

`title` is removed from the card. The display name is derived from the component label. `order` is removed from new run records, and the stack selector is removed from the order screen.

- *Why:* the title existed only because the planner wrote one, and the stack was a single fixed option whose only effect was a line of text added to the order for the planner. Neither is read by the checker or the stub, and the executor workspace is already the React + TypeScript project.
- *Alternative:* keep a `title` field filled with the component label. Rejected: it stores derived data in the hashed card for no reader.
- *Note for the owner:* removing the stack selector is a consequence of removing the order text, not something decided separately; it is cheap to restore if a second stack is planned.

### 2. The check list comes from the checker sources, read like the registry already reads them

The listing adds `checks: { id, title }[]` per component. The registry extracts them from the checker sources with the same approach as `CHECK_DEFINITION`: an `id: '...'` followed by `title: '...'` in `checks.mjs` and in `checker/lib/checks.mjs`, from the snapshot directory or from `HEAD`. `build` gets a title, and the shared check definitions are exposed in one place so the extraction (and the checker's own `checkIds`) cannot disagree.

- *Why:* it needs no new running process and keeps the listing working on a dirty tree. No second list exists to drift from the checker.
- *Alternative A:* a `--list-checks` option on the checker, run by the controller. Authoritative, but needs a checked-out snapshot with installed dependencies for a plain listing, and breaks the dirty-tree guarantee of the endpoint.
- *Alternative B:* a `checks` array in `component.json`. Duplicates the ids in a second file; rejected.
- *Guard:* a test asserts that the ids extracted from the sources equal the ids a checker run reports for `button`, so a source that the regular expression cannot read fails a test, not silently shortens the list.

### 3. Task text: component, params, checks

`renderTask` writes the component, the effective params (as now) and a "Checks that will verify the result" list of `id: title`. The prose `Requirements:` and `Notes:` sections disappear.

- *Why:* the executor still needs to know "reachable by Tab", "focus visible", "does not submit a form". Titles say it. The checker stays hidden from the executor; only the names are shown, not the code.
- *Risk:* a vague title tells the executor little. Mitigation: titles are part of the spec (`Checks have titles`) and are reviewed with the check; the existing titles are already sentences.

### 4. Creating a run: `component` + `params`, no planner

`POST /runs` takes `{ component?, params?, checkerDigest? }`; the CLI takes `--component` and `--params` (JSON) instead of `--order` and `--card`. `planner.ts`, `PlannerError`, the `generate` dependency and the claude "generator" in `cli.ts` are removed. The panel's `Draft the card` button becomes `Create run` and opens the card review screen, where the params can still be changed (a change gives a new card version and voids an approval).

- *Why:* with no text to interpret, a model call has no job. Removing it also removes the 422 "planner output not valid" path and a failure mode that was not the checker's.
- *Alternative:* keep an optional free-text "wishes" field. Rejected by the owner: it cannot be verified and would again look like approved criteria.

### 5. Old runs stay readable; their hash is not recomputed

`CardSchema` parses with unknown keys stripped on read (zod's default), so a stored card with `title`, `requirements` and `notes` loads as `component` + `params`. The stored `cardHash` and `approval` are used as recorded; they are not recomputed from the stripped card. New cards reject the removed fields on input (API, CLI, edit) so a client cannot keep sending prose that would be ignored. Both behaviours are specified (`Card is a component and its params`, `Cards stored before this change stay readable`).

- *Unconfirmed:* whether `RunStore` recomputes a hash anywhere on read. The first task of the run-control group verifies this and adds the test; if it does, that path must use the stored value for old runs.
- *Alternative:* migrate stored runs. Rejected: `runs/` is git-ignored local state and finished runs have no need to change.

### 6. Diff summary is computed in the panel from the diff text

The panel already fetches the diff text. It parses the `diff --git a/x b/x` headers and counts `+` and `-` lines (not the `+++`/`---` headers), marks binary entries, and renders a file list with the full diff in `<details>`. No API or evidence change; `diff.patch` stays the single source.

- *Alternative:* a server-side `numstat` endpoint. More surface for a display detail; rejected.
- *Edge cases:* renames and `GIT binary patch` sections are listed by name without counts.

### 7. `visual-reference` is removed from the checker, the report and the panel

`checkIds` and `main.mjs` stop producing it. `not-run` stays a valid status for checks that did not execute (build failure, environment error, prebuilt `--dist`). The panel test that used `visual-reference` as its `not-run` example uses a check skipped after a build failure instead. `docs/checker.md`, `docs/panel.md`, `docs/demo.md`, `CLAUDE.md` (the check-order line "visual comparison (only with a reference)") and `factory-assessment.md` state that the factory does not compare screenshots, as a limit and not as a pending check.

- *Alternative:* keep the row labelled "not supported". Rejected: still a row that can never change.

## Risks / Trade-offs

- [Executor gets less guidance than from prose] → check titles are the contract (Decision 3); the stub and the real executor are both exercised by the existing run tests, and the e2e flow runs a full order to a green run.
- [Regex extraction misses a check] → the guard test in Decision 2 compares extraction with a real report.
- [Any checker edit changes the checker digest and the isolation manifest] → expected; the snapshot for the new commit is created on the next run (`docs/isolation.md`), and runs recorded earlier keep their own digest.
- [Recorded demo evidence in `evidence/` lists `visual-reference`] → regenerate it with `npm run demo` after the checker change, so the recorded runs match the documented report shape.
- [**BREAKING** API and CLI: `order` and `card` inputs go away] → the only clients are the panel and the CLI in this repository, both changed in the same change; `docs/factory.md` is updated.

## Migration Plan

1. Land checker changes first (titles, `visual-reference` removal), then the registry listing, then the card and API, then the panel; each step keeps its own tests green.
2. Regenerate `evidence/` with the demo once the checker is committed.
3. Existing `runs/` data needs no migration (Decision 5). Rollback is a revert of the change; old runs are unaffected because nothing is rewritten.
