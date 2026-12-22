# Tasks

## 1. Controller

- [x] 1.1 Add `timeLimitSeconds` (default 600, positive) to `factory/config.ts` and `--time-limit` to `factory/cli.ts` with usage text, and record it in the run limits (optional for stored runs), with comments/JSDoc (also replace the "no wall-clock limit" comment). Verify with tests for the default, an invalid value and the CLI option.
- [x] 1.2 Add the `time-limit` event to `factory/core/states.ts` and the timer and handoff to `factory/controller.ts` (design.md, Decisions), with comments/JSDoc. Verify with `states.test.ts` and controller tests: a hanging executor process with a limit of about 1 s ends as `handed-to-human`, its process is gone, the checker did not run and the note names the limit; the same for a hanging checker; a human stop stays `stopped`; a passed run is unaffected after the limit would have expired.
- [x] 1.3 Update `docs/factory.md` (setting, limits, statuses, stop behaviour, CLI example) and verify the documented option appears in the CLI usage; run `npm test -- factory` and `npm run typecheck`.

## 2. Panel

- [x] 2.1 In `panel/src/` show `run.note` for a `handed-to-human` run whose last attempt verdict is `stopped`, add the `time-limit-reached` event to the known types and its wording, and fix the "no time limit exists" comment in `RunScreen.tsx`, with comments/JSDoc. Verify with a panel test that the message names the time limit and not the attempt limit; run `npm test -w panel` and `npm run build -w panel`.
- [x] 2.2 Update `docs/panel.md` (activity indicator sentence and the handoff table) and verify the quoted message matches the panel text.

## 3. Project documents

- [x] 3.1 Update `factory-assessment.md` (3.3 with the test as evidence of the refusal, remove "No time limit" from Limits), `docs/project-card.md` (time line and handoff line: 10 minutes), `docs/pull-request.md`, `docs/video-script.md` and `CLAUDE.md` ("no time limit"); verify with `grep -rniE "no (wall-clock )?time limit|no wall-clock"` outside `openspec/` and `node_modules`.

## 4. Run time in the panel

- [x] 4.1 Record the applied limit in `factory/controller.ts` at start and show the run time against it in `panel/src/RunScreen.tsx`, with comments/JSDoc; update `docs/panel.md` and `docs/factory.md`. Verify with a controller test and panel tests (time counted from the start; no line without a limit); run `npm test -- factory`, `npm test -w panel`, `npm run build -w panel` and `npm run typecheck`.
