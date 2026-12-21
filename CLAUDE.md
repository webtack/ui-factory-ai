# CLAUDE.md

Project guidance for Claude Code. Global rules in `~/.claude/CLAUDE.md` apply as well; this file adds project specifics.

## Project

**UI Component Factory** is a crash-course assignment ("software factories"). It is a controlled pipeline that creates a UI component and independently proves that it can be accepted. The slogan: *a good-looking component is not yet a correct one.*

The first (and only planned) scope is a single component class: a **"Save" button**. The starting ideas live in `docs/goal.md` and `docs/project-card.md` (Ukrainian). They are seed inputs only, not a reference: once specs are approved, the approved OpenSpec specs (`openspec/specs/`, and change deltas until archived) and the `docs/` pages describing them are the source of truth. On any conflict the approved specs win.

### Core principles

- **The agent saying "done" does not mean the result is accepted.**
- The checker is code, not another model asked to "rate the quality".
- The executor agent must not be able to change independent tests, reference images or the controller.
- A run is bounded by attempts only: the initial attempt plus two fixes, then a human decides (no time limit).
- Status after passing checks is "checks passed, awaiting human acceptance", never "published".
- A check that was not run (for example a visual reference was not provided) is reported as "not run", never as "passed".
- Automated accessibility checks do not prove full accessibility; reports must state the limits of what was verified.

### Pipeline

`Approved requirement (human)` -> `Executor agent (code, examples, tests)` -> `Checker (independent checks)` -> `Report (tests, logs, verdict)` -> pass: `Human decision` -> `Publication`; fail: `Rejection` -> back to the executor.

Check order: cheap first (format, types, build), then unit tests, browser behaviour, accessibility, visual comparison (only with a reference), then review.

### Proposed stack (a recommendation, not a requirement)

React + TypeScript (Vite demo page), Vitest (unit), Playwright (browser behaviour), axe-core (accessibility). Storybook is not planned. Confirm against the code before relying on it: nothing is implemented yet.

## Status

The repository is freshly initialised: only the seed docs (`docs/goal.md`, `docs/project-card.md`), OpenSpec scaffolding and seven planned changes in `openspec/changes/` exist. There is no source code, build or test tooling yet, so there are no build/test commands to list. Update this file when they appear.

## Workflow

- Behaviour is specified with OpenSpec (`openspec/`): proposal, specs, design and tasks per change. Start with `/openspec-propose "<idea>"`.
- `openspec/config.yaml` holds the task rules (comments/JSDoc and `docs/` updated in the same task group).
- Skills live in `.agents/skills/` (also available from `.claude/skills/`).

## Conventions

- Chat with the owner is in Ukrainian; all documentation, OpenSpec artifacts and code comments are in English. `docs/goal.md` is the existing exception and predates this rule.
- `docs/` should describe what exists and works now; add `docs/README.md` as the entry point when the first documented behaviour lands.
- Commit only when the owner asks. Use Conventional Commits. Do not add `Co-Authored-By` or "Generated with" lines to commit messages or PR descriptions (the owner's rule overrides the default attribution).
- Run only the tests of the area you changed; run the whole suite only for project-wide changes, and report what ran and why the rest was skipped.
