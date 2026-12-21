## 1. Controller and isolation record

- [x] 1.1 Make `checkerDigest` optional in `createRun`: when absent, require a clean tree, create or reuse the snapshot of `HEAD` and store its manifest root hash with `checkerDigestSource: 'auto'`; when present, store `supplied`. Add English JSDoc with `@example`; state it in the verification.
- [x] 1.2 Add `checkerDigestSource` to the run record and the isolation record (`factory/isolation/record.ts`). JSDoc updated.
- [x] 1.3 Tests (`npm test -- factory`): auto digest equals the snapshot root hash; supplied mismatch still refuses; a snapshot file changed after creation ends as `isolation-violation`; the source appears in both records.
- [x] 1.4 Docs: update `docs/factory.md` (Setup, Running a stub run) and `docs/isolation.md` (approved digest section, with the "not a review" statement and an example).

## 2. API and CLI

- [x] 2.1 `POST /runs`: `checkerDigest` optional (`factory/api.ts`); `--checker-digest` optional in `factory/cli.ts`; usage text and JSDoc updated.
- [x] 2.2 Tests for the API and CLI without a digest and with one (`npm test -- factory`).
- [x] 2.3 Docs: update the API table and the CLI examples in `docs/factory.md` and `docs/README.md`.

## 3. Panel

- [x] 3.1 Remove the digest input from `panel/src/OrderScreen.tsx` and the `checkerDigest` requirement from `panel/src/api.ts`; show the digest and its source read-only after the run is created. JSDoc updated.
- [x] 3.2 Update panel tests (`npm test -w panel`) and the end-to-end flow (`npm run test:e2e -w panel`).
- [x] 3.3 Docs: update `docs/panel.md` (Start, Order screen, worked example) so it no longer asks for the digest command.

## 4. Verification

- [x] 4.1 Run `npm run typecheck`, `npm test -- factory`, `npm test -w panel`, `npm run test:e2e -w panel`; run `openspec validate auto-checker-digest`. Report which tests ran and why the rest were skipped.
