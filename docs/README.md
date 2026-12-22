# UI Component Factory

A crash-course project about "software factories": a controlled pipeline that creates a UI component and independently proves that it can be accepted. *A good-looking component is not yet a correct one.*

The first component is an accessible **Button** (component id `button`). An order is a component and one optional free-text instruction for the executor. The requirement card a human approves is exactly that, and it is shown with the list of checks the checker will run for the component. No automated check verifies the instruction: the person who accepts the result does ([checker.md](checker.md), [factory.md](factory.md)). The factory accepts a card only for a component the checker has checks for. The agent saying "done" does not mean the result is accepted: acceptance is decided by independent checks and, finally, by a human.

## Documents

- [goal.md](goal.md): the original goal of the assignment (Ukrainian, a seed input).
- [project-card.md](project-card.md): the project card (Ukrainian, a seed input).
- [button.md](button.md): the Button: props, states, keyboard behaviour, demo page contract.
- [checker.md](checker.md): the independent acceptance checker: command, exit codes, checks, report, limits.
- [isolation.md](isolation.md): how the executor is kept from changing the checker: snapshot, manifest, policy, record, limits.
- [factory.md](factory.md): the factory controller: run flow, limits, statuses, evidence layout, CLI and local API.
- [panel.md](panel.md): the web panel: start, the four screens, status meanings, a worked example.
- [demo.md](demo.md): the seeded defect demo: rejection of a `div` button and acceptance of the fix by the same checker.
- [submission-checklist.md](submission-checklist.md): what the course asks for in the submission and where each item lives.
- [video-script.md](video-script.md): the script and shot list of the demo video.
- [pull-request.md](pull-request.md): the draft pull request description.
- [../factory-assessment.md](../factory-assessment.md): the self-assessment against the course's 35 principles, with evidence and limits.
- [../evidence/demo.md](../evidence/demo.md): the recorded demo run, from SHA to verdict.

## Quick start

See the whole idea in two minutes: the factory rejects a button that looks right but cannot be reached with `Tab`, then accepts the correct one with the same checker.

```
npm install
npx playwright install chromium    # once
git fetch origin demo/defect:demo/defect   # the defective version (needs a clone with that branch)
npm run demo -- --overwrite      # --overwrite: replace the committed record in evidence/
```

The last line says `Demo OK`; the summary is written to `runs/<run-id>/demo.md` and the whole record is copied into `evidence/`, replacing the committed one. Details, options and exit codes: [demo.md](demo.md). The result is never "accepted" by the demo: a human decides.

## Setup

Requires Node.js 22.12 or newer.

```
npm install
```

## The result of a run

A run whose checks passed leaves the component in `runs/<run-id>/component/`; your repository is not changed. Copy it into a project:

```
cp -R runs/<run-id>/component/. ../my-app/src/button/
```

Details and an import example: [factory.md](factory.md#result).

## Everyday use

| Command | What it does |
| --- | --- |
| `npm run dev` | Serves the demo page with live reload (default `http://localhost:5173/`). |
| `npm run build` | Builds the demo page into `dist/`. |
| `npm run typecheck` | Type-checks the project with `tsc --noEmit`. |
| `npm test` | Runs all unit tests once. |
| `npm test -- src/button` | Runs only the button tests. |
| `npm run check:acceptance` | Builds the project and runs the independent browser checks (needs `npx playwright install chromium` once). |
| `npm run test:checker` | Runs the checker's own self-tests against its fixtures. |
| `npm run isolation:verify -- <snapshot\|verify> --sha <sha>` | Creates or verifies the read-only checker snapshot (see [isolation.md](isolation.md)). |
| `npm run factory -- <run\|decide\|status\|serve>` | Runs the factory pipeline, records the human decision, or starts the local API and the panel (see [factory.md](factory.md)). |
| `npm run demo -- --overwrite` | Runs the seeded defect demo; the run goes to `runs/<run-id>/` and its record replaces `evidence/` (see [demo.md](demo.md)). |
| `npm run build -w panel` | Builds the panel into `panel/dist`; `factory serve` runs it by itself before starting (see [panel.md](panel.md)). |
| `npm test -w panel` / `npm run test:e2e -w panel` | Panel component tests / one browser flow with a scripted executor (no model call). |

## Project layout

- `src/button/`: the `Button` component, its CSS and its unit tests.
- `demo/`: the demo page (`index.html`, `main.tsx`) that exercises the button.
- `checker/`: the independent acceptance checker: shared code in `lib/`, one folder per supported component in `components/<id>/` with its checks, fixtures and self-tests.
- `factory/isolation/`: checker snapshot, integrity manifest, executor policy and isolation record.
- `factory/`: the controller (state machine, executors, API, CLI); `runs/` holds its git-ignored evidence.
- `panel/`: the web panel (npm workspace) with its tests and end-to-end flow.
- `scripts/demo/`: the seeded defect demo runner and its run summary; `evidence/` holds the committed record of one run.
- `docs/`: this documentation.
