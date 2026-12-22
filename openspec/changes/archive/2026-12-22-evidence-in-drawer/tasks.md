## 1. Diff and evidence in the drawer

- [x] 1.1 Add the `evidence` target to `CodeDrawer`, open the links under an attempt table in it and remove `EvidenceViewer`; verify new and changed public code has comments and JSDoc and `npm run typecheck -w panel` passes
- [x] 1.2 Update the component tests and the end-to-end test; verify `npm test -w panel` and `npm run test:e2e -w panel` pass
- [x] 1.3 Update `docs/panel.md`; verify it describes the drawer for the diff and evidence

## 2. Drawer over the page

- [x] 2.1 Remove the wide-screen `body` padding and drawer width rules from `panel/src/styles.css` and update the CSS comment; verify new and changed code is commented and `npm run build -w panel` passes
- [x] 2.2 Check in the end-to-end test that opening the drawer on a wide viewport leaves the position and width of the page content unchanged, and adjust steps that click under the drawer; verify `npm test -w panel` and `npm run test:e2e -w panel` pass
- [x] 2.3 Update `docs/panel.md`; verify it says the drawer opens over the page and hides what is under it until closed
