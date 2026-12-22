# Tasks

## 1. Instruction block follows the decision

- [x] 1.1 In `panel/src/ResultScreen.tsx`, derive the instruction section's heading, text and tone from the run status (wording in proposal.md), with English JSDoc on the added code and the component comment updated; verify with `npm run typecheck` and that the comments are present.
- [x] 1.2 Extend `panel/src/screens.test.tsx` for `passed-awaiting-human`, `accepted`, `declined` and a status without a decision; verify with `npm test -w panel`.
- [x] 1.3 Assert in `panel/e2e/flow.spec.ts` that after "Accept" the instruction is marked as accepted, also after a reload; verify with `npm run build -w panel` and `npm run test:e2e -w panel`.
- [x] 1.4 Update the "Instruction" description of the result screen in `docs/panel.md`; verify it matches the shipped wording.

## 2. Reason column only when there are reasons

- [x] 2.1 In `panel/src/ResultScreen.tsx`, render the "Reason" header and cells only when at least one check has a reason, with an English comment; verify with `npm run typecheck` and that the comment is present.
- [x] 2.2 Cover both cases (no reasons, at least one reason) in `panel/src/screens.test.tsx`; verify with `npm test -w panel`.
- [x] 2.3 Describe when the column appears in the result screen section of `docs/panel.md`; verify it matches the behaviour.
