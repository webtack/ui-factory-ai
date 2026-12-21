# Evidence: seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Run `run-20261221-191157-96ee9c`, final status `passed-awaiting-human` (checks passed; **not accepted**, a human decides).
Command: `npm run demo`

## SHA to verdict

| Version | Source | Verified commit | Checker exit | Verdict | Failed checks |
| --- | --- | --- | --- | --- | --- |
| Defective version (div button) | `demo/defect` @ `9ac812660cc2` | `851d2dedc836` | 1 | failed | `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space` |
| Corrected version (native button) | `HEAD` @ `bcabe2767d25` | `db5f14efd9ec` | 0 | passed | none |

Checker manifest hash (identical for every attempt): `c03dba088ddcd35ce8ca697391de914a74bc0d21fdf1dbc17a358ae3d62a9cdd`

## Contents

- `defective/`: Defective version (div button) (attempt 1): `sha.txt`, `command.txt`, `manifest-hash.txt`, `isolation-record.json`, `report/report.md`, `report/report.json`, `checker.log`, `diff.patch`.
- `corrected/`: Corrected version (native button) (attempt 2): `sha.txt`, `command.txt`, `manifest-hash.txt`, `isolation-record.json`, `report/report.md`, `report/report.json`, `checker.log`, `diff.patch`.
- `run.json`, `events.jsonl`, `card.json`, `approval.json`: the controller record of the whole run.
- `index.json`: this index in machine-readable form.

The automated checks do not prove full accessibility; `visual-reference` is `not-run` because no reference image was provided.

Local absolute paths in the recorded files were replaced by `<repo>` (the checkout) and `<tmp>` (the temporary workspace) before publication. A fresh `npm run demo` writes real paths.
