# Evidence: seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Run `run-20261221-215220-e515c6`, final status `passed-awaiting-human` (checks passed; **not accepted**, a human decides).
Command: `npm run demo`

## SHA to verdict

| Version | Source | Verified commit | Checker exit | Verdict | Failed checks |
| --- | --- | --- | --- | --- | --- |
| Defective version (div button) | `demo/defect` @ `9ac812660cc2` | `fc07db440421` | 1 | failed | `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space`, `param-text` |
| Corrected version (native button) | `HEAD` @ `2d87416d3c5c` | `ed312eabbc42` | 0 | passed | none |

Checker manifest hash (identical for every attempt): `c6ffd3e268f1909912fbbd6e51e0300bd6c7b8f8b6a87ff03c3da95b1971b5ac`

## Contents

- `defective/`: Defective version (div button) (attempt 1): `sha.txt`, `command.txt`, `manifest-hash.txt`, `isolation-record.json`, `report/report.md`, `report/report.json`, `checker.log`, `diff.patch`.
- `corrected/`: Corrected version (native button) (attempt 2): `sha.txt`, `command.txt`, `manifest-hash.txt`, `isolation-record.json`, `report/report.md`, `report/report.json`, `checker.log`, `diff.patch`.
- `run.json`, `events.jsonl`, `card.json`, `approval.json`: the controller record of the whole run.
- `index.json`: this index in machine-readable form.

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
