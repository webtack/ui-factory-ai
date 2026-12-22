# Tasks

## 1. Run panel link

- [x] 1.1 In `panel/src/App.tsx`, make `Run panel` link to `#`, stop following the open run when the address names neither a run nor another page, and remove the `New order` link; update the comments and JSDoc of the changed code. Verify with tests in `panel/src/screens.test.tsx` for the three scenarios of the delta spec and `npm test -w panel`.
- [x] 1.2 Update `docs/panel.md`: what `Run panel` opens, and that a run left this way is opened again from `Runs`. Verify that the text matches the behaviour of 1.1.
- [x] 1.3 Verify the whole flow in a real browser with `npm run build -w panel` and `npm run test:e2e -w panel`.
