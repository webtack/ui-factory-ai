# Tasks

## 1. Panel scaffold and data layer

- [ ] 1.1 Scaffold `panel/` (Vite, React, TypeScript, Vitest) and the controller static-serving route; verify `npm run build -w panel` output is served at the controller root.
- [ ] 1.2 Implement the API client and the SSE-fed store with refetch on reconnect; verify unit tests with a mocked event stream, including reconnect replay. Public code has English JSDoc.

## 2. Screens

- [ ] 2.1 Implement the order screen with card review, edit and "Approve and run" bound to a card version; verify component tests for approve and for edit-invalidates-approval.
- [ ] 2.2 Implement the run screen (stage, attempt/limit, event list, sandboxed preview, stop with "stopping" state); verify component tests for event order and the stop flow.
- [ ] 2.3 Implement the result screen (verdict, checks table with `not-run`, SHA, diff, evidence link, accept/decline) and the handoff messages; verify component tests for every status in the spec, including "awaiting human acceptance" showing neither choice preselected.

## 3. End to end and docs

- [ ] 3.1 Add one Playwright flow against the stub executor (order, approve, run, rejected attempt, passing attempt, accept); verify it passes with `npm run test:e2e -w panel`.
- [ ] 3.2 Write `docs/panel.md` (how to start, the three screens with a worked example from the "Save" button order, status meanings); verify the documented start command opens the panel.
