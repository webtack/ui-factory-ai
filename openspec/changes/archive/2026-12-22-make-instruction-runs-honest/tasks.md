# Tasks

## 1. Executor login

- [x] 1.1 Pass the token and `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` to the `claude` executor, with English JSDoc; verify with `npm test -- factory/isolation factory/executors factory/controller` (environment wins; settings fallback takes only the token; missing or broken file; generated run files do not contain the value; `GITHUB_TOKEN` still absent).
- [x] 1.2 Limit the `claude` command to `--tools Read,Edit,Write,Glob,Grep` with `--strict-mcp-config`, `--permission-mode acceptEdits` and `--permission-prompts none`, with JSDoc; check the flags against `claude --help`; verify with `npm test -- factory/executors`.
- [x] 1.3 Update `docs/isolation.md` (token, tools, scrubbing, limits), `factory-assessment.md` (executor permissions) and `docs/factory.md` (how to provide the token; remove the claim that `executorEnvAllow` can be set from the command line); verify the pages match the code.

## 2. Nothing changed is not passed

- [x] 2.1 Add the `no-changes` event and the handoff in `factory/core/states.ts` and `factory/controller.ts`, with JSDoc; verify with `npm test -- factory` (instruction with exit 0 and exit 1 without changes; no instruction; isolation violation still wins; checker not called).
- [x] 2.2 Show the handoff message in the panel result screen instead of the attempt-limit text, with JSDoc; verify with `npm test -w panel`.
- [x] 2.3 Document the outcome in `docs/factory.md` and `docs/panel.md`; verify the wording matches what the run shows.

## 3. Executor capability and visibility

- [x] 3.1 Add `followsInstructions` to the executor setup and refuse an instruction at create, edit and start, with JSDoc and updated CLI usage text; verify with `npm test -- factory` (existing instruction tests inject a capable executor).
- [x] 3.2 Add `GET /executor`, with JSDoc; verify with `npm test -- factory/api`.
- [x] 3.3 Show the active executor on the order and the card and block the instruction for an incapable one, with JSDoc; give the end-to-end harness a capable executor that changes a file; verify with `npm test -w panel`, `npm run build -w panel` and `npm run test:e2e -w panel`.
- [x] 3.4 Update `docs/factory.md`, `docs/panel.md` and `factory-assessment.md` (the stub no longer ignores an instruction); verify the documented commands run as written.

## 4. Integration

- [x] 4.1 Run `npm run typecheck` and `npm run demo` (written to a scratch `--evidence` directory, so recorded evidence is not replaced) and verify both succeed.
- [x] 4.2 With the owner's consent (it spends model budget), run `npm run factory -- serve --budget 5 --executor claude` on a clean tree, order an instruction and verify the executor logs in and changes the component; record the result, including a failure.

  Result (2026-12-22, `claude` 2.1.355, run `run-20261222-081610-8e897b` in a throw-away clone of the working tree with this change committed there), instruction `Label the button "Pay"`: the executor logged in with the token, exited 0 after 23 s and changed `demo/main.tsx`, `src/button/Button.tsx`, `src/button/Button.test.tsx` and `docs/button.md`; all eight checks passed; the run ended `passed-awaiting-human` and was not decided. None of the 16 run files contained the token. `executor.log` reported that the permission mode was forced to `default` (see design.md, Risks). The factory does not run the executor's own tests; run by hand afterwards on the attempt commit, `npm test -- src` passed (5 tests).
