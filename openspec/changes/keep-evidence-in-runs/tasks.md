# Tasks

## 1. Demo writes into the run directory

- [x] 1.1 Replace the export in `scripts/demo/` with a writer of `runs/<id>/demo.md`, remove the `--evidence` option and `evidenceDir`, print the run directory, with English comments and JSDoc on the changed public code; verify `npm test -- scripts` passes with assertions on the summary and that nothing is written outside the run and snapshot locations
- [x] 1.2 Update `docs/demo.md` (output, options, how to read the run directory) and the demo rows of `docs/README.md`; verify no text in them tells the reader to use `evidence/` or `--evidence`

## 2. Record the run and remove the old directories

- [ ] 2.1 After the owner has committed group 1, run `npm run demo` on the clean tree; verify exit code 0 and `runs/<id>/demo.md` lists both versions
- [ ] 2.2 Add the `.gitignore` exception for that run and replace local paths with `<repo>` and `<tmp>`; verify `git status` lists only that run without `preview/`, includes its `.log` files, and a search for `/Users/` and `/var/folders/` in it finds nothing
- [ ] 2.3 Delete `evidence/` and `evidence-claude/` and their `.gitignore` lines; verify `git ls-files 'evidence*'` is empty after staging

## 3. Documentation and submission files

- [ ] 3.1 Point `factory-assessment.md` at the committed run and put into it a table of both outcomes (source SHA, verified SHA, command, exit code, failed checks, manifest hash, path); rewrite the `claude` run mention to refer to the video demo; verify every cited path exists
- [ ] 3.2 Update `docs/pull-request.md` (same table and paths), `docs/submission-checklist.md`, `docs/video-script.md`, `docs/project-card.md`, `docs/isolation.md`, `docs/README.md` and `CLAUDE.md`; verify a search for `evidence/` and `evidence-claude` outside `openspec/changes/` finds only the panel API route `evidence/:file` (code, tests, docs) and the main spec that is synced on archive

## Workflow follow-up

- The owner records the video, adds its time codes to the pull request and `factory-assessment.md`, and pushes `demo/defect` to the fork.
