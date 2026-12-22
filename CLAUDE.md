# CLAUDE.md

Project guidance for Claude Code. Global rules in `~/.claude/CLAUDE.md` apply as well; this file adds project specifics.

## Project

**UI Component Factory** is a crash-course assignment ("software factories"). It is a controlled pipeline that creates a UI component and independently proves that it can be accepted. The slogan: *a good-looking component is not yet a correct one.*

The first (and only planned) scope is a single component class: a **"Save" button**. The approved OpenSpec specs (`openspec/specs/`, and change deltas until archived) and the `docs/` pages describing them are the source of truth.

### Core principles

- **The agent saying "done" does not mean the result is accepted.**
- The checker is code, not another model asked to "rate the quality".
- The executor agent must not be able to change independent tests, reference images or the controller.
- A run is bounded by attempts (the initial attempt plus two fixes) and by time (10 minutes by default), then a human decides.
- Status after passing checks is "checks passed, awaiting human acceptance", never "published".
- A check that was not run (for example a visual reference was not provided) is reported as "not run", never as "passed".
- Automated accessibility checks do not prove full accessibility; reports must state the limits of what was verified.

### Pipeline

`Approved requirement (human)` -> `Executor agent (code, examples, tests)` -> `Checker (independent checks)` -> `Report (tests, logs, verdict)` -> pass: `Human decision` -> `Publication`; fail: `Rejection` -> back to the executor.

Check order: cheap first (format, types, build), then unit tests, browser behaviour, accessibility, then review. Screenshots are not compared: there is no reference-image mechanism, so no visual check exists.

### Proposed stack (a recommendation, not a requirement)

React + TypeScript (Vite demo page), Vitest (unit), Playwright (browser behaviour), axe-core (accessibility). Storybook is not planned. Implemented so far: React, TypeScript, Vite, Vitest. Playwright and axe-core are root devDependencies used only by `checker/`.

## Documentation

Read the page for the area you are changing, and update it in the same change. [docs/README.md](docs/README.md) is the entry point.

| Page | What it covers |
| --- | --- |
| [docs/button.md](docs/button.md) | The `Button` component and its usage |
| [docs/factory.md](docs/factory.md) | The controller, its configuration and CLI |
| [docs/checker.md](docs/checker.md) | The independent acceptance checker |
| [docs/isolation.md](docs/isolation.md) | Checker isolation, its guarantees and limits |
| [docs/panel.md](docs/panel.md) | The web panel |
| [docs/demo.md](docs/demo.md) | The seeded defect demo and its record |

Submission: [factory-assessment.md](factory-assessment.md), [docs/submission-checklist.md](docs/submission-checklist.md), [docs/video-script.md](docs/video-script.md), [docs/pull-request.md](docs/pull-request.md).

## Status

The change `button-component` is implemented and archived: the project scaffold (React + TypeScript, Vite, Vitest), the `Button` component, its demo page and the executor's own unit tests exist. Main spec: `openspec/specs/accessible-button/`. `factory-controller`, `factory-panel`, `seeded-defect-demo` and `submission-pack` are implemented and archived (main specs: `openspec/specs/factory-run-control/`, `openspec/specs/run-evidence/`, `openspec/specs/factory-panel/`, `openspec/specs/controlled-defect-demo/`). `isolate-component-output` (a run leaves the project repository unchanged and delivers the component folder) is implemented and archived too, and so is `panel-progress-and-cost` (the panel shows executor activity and cost; the result screen no longer shows a diff). `budget-only-for-claude` (a budget is required for the `claude` executor only) is implemented and archived too. `keep-evidence-in-runs` (the demo record stays in its run directory; the separate evidence folders are gone) is implemented and archived too. `fixed-evidence-folder` (the demo record has the fixed place `evidence/`, replaced only with `--overwrite`) is implemented and archived too. `run-progress-table` (the panel shows progress as a table by check and attempt, with each attempt's diff and evidence, and a `Demo record` page) is implemented and archived too. `attempt-step-tables` (live check progress, one step table per attempt and a drawer with the code behind each step) is implemented and archived too. `split-checks-into-files` (each check has its own file, and the code drawer shows only that check) is implemented and archived too. `edit-diff-and-remark` (the drawer of an edit shows one diff and the executor's remark before it) is implemented and archived too. `one-row-per-file` (one table row per file, a loader row, and the whole changed file as a diff in the drawer, recorded in `full.patch`) is implemented and archived too. `evidence-in-drawer` (the diff and evidence open in the code drawer, which lies over the page) is implemented and archived too. `drawer-backdrop` (an overlay dims the page behind the drawer and closes it on click) is implemented and archived too. `run-history-page` (the panel lists the stored runs on a `Runs` page and opens any of them) is implemented and archived too. `run-panel-opens-new-order` (the `Run panel` link always opens the new order form) is implemented and archived too. `add-run-time-limit` (a run is limited to 10 minutes by default, and the panel shows the run time against the limit) is implemented and archived too. `show-run-durations` (a running attempt's duration grows, and the result screen shows the total run time) is implemented and archived too. `add-seed-defect-flag` (`--seed-defect` makes every attempt fail on the defect of `demo/defect`, and the panel labels such runs) is implemented and archived too. No planned changes remain in `openspec/changes/`. The submission files are `factory-assessment.md` (repository root), `docs/submission-checklist.md`, `docs/video-script.md` and `docs/pull-request.md`.

### Layout and commands

- `src/button/`: `Button.tsx`, `button.css`, `Button.test.tsx` (jsdom unit tests; they do not prove real keyboard behaviour).
- `demo/`: the demo page. Its `data-testid` values (`save-button`, `save-counter`, `save-button-disabled`, `disabled-counter`) are a public contract for the checker; changing them needs a spec change.
- `npm run dev` serves the demo, `npm run build` writes it to `dist/`, `npm run typecheck` runs `tsc --noEmit`, `npm test` runs Vitest once (`npm test -- src/button` for one area).
- `factory/isolation/`: checker snapshot, executor workspace (component folder, demo stand, build configuration), integrity manifest, executor policy, isolation record (`npm run isolation:verify`; tests `npm test -- factory/isolation`; `docs/isolation.md`).
- `checker/`: the independent acceptance checker; shared code in `lib/`, one folder per supported component in `components/<id>/`, one file per check in its `checks/` and in `lib/checks/` (today `button`; the folder layout is the component registry the controller reads) (`npm run check:acceptance`; self-tests: `npm run test:checker`; shares the root dependencies); `docs/checker.md` describes it.
- `factory/`: the controller (`controller.ts`, `core/`, `executors/`, `api.ts`, `cli.ts`; `npm run factory -- run|decide|status|serve`; `run` and `serve` take `--seed-defect`, the injection shared with the demo is in `core/defect.ts`; tests `npm test -- factory`; `docs/factory.md`). Run evidence goes to git-ignored `runs/`, with the component of a passed run in `runs/<id>/component/`; a run creates no branch or worktree in the project. The record of one demo run is committed in `evidence/`.
- `scripts/demo/`: the seeded defect demo (`npm run demo -- --overwrite` replaces `evidence/`; tests `npm test -- scripts`; `docs/demo.md`); the defective button lives on the branch `demo/defect`, the committed record of one run in `evidence/` (`export.ts` writes it).
- `panel/`: the web panel (npm workspace; `npm run build -w panel`, `npm test -w panel`, `npm run test:e2e -w panel`); `factory serve` builds and serves it; `docs/panel.md` describes it.
- Node.js 22.12 or newer. `docs/README.md` is the docs entry point; `docs/button.md` describes the component.

## Workflow

- Behaviour is specified with OpenSpec (`openspec/`): proposal, specs, design and tasks per change. Start with `/openspec-propose "<idea>"`.
- `openspec/config.yaml` holds the task rules (comments/JSDoc and `docs/` updated in the same task group).
- Skills live in `.agents/skills/` (also available from `.claude/skills/`).

## Conventions

- `docs/` should describe what exists and works now; `docs/README.md` is the entry point.
- Commit only when the owner asks. Use Conventional Commits. Do not add `Co-Authored-By` or "Generated with" lines to commit messages or PR descriptions (the owner's rule overrides the default attribution).
- Run only the tests of the area you changed; run the whole suite only for project-wide changes, and report what ran and why the rest was skipped.
