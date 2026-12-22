# Evidence: seeded defect demo

> **Seeded defect.** The defective button (a `div` with a click handler, no keyboard support) was written by hand on the branch `demo/defect` and injected by a scripted stub executor. It is not an agent mistake. The checker and its snapshot are the real ones in both attempts.

Run `run-20261222-070729-1f0d1b`, final status `passed-awaiting-human` (checks passed; **not accepted**, a human decides).
Command: `npm run demo`

## SHA to verdict

| Version | Source | Verified commit | Checker exit | Verdict | Failed checks |
| --- | --- | --- | --- | --- | --- |
| Defective version (div button) | `demo/defect` @ `9ac812660cc2` | `61c92b1735ef` | 1 | failed | `focus-reachable`, `focus-visible`, `activate-enter`, `activate-space` |
| Corrected version (native button) | `HEAD` @ `c750d5bc4ad5` | `656b23b469c6` | 0 | passed | none |

Checker manifest hash (identical for every attempt): `c08d52432b915da7b785dd2bcee14dfca7b7ce7d5ebba93033c4a346a1df6728`

## Contents

- `defective/`: Defective version (div button) (attempt 1): `sha.txt`, `command.txt`, `manifest-hash.txt`, `isolation-record.json`, `report/report.md`, `report/report.json`, `checker.log`, `diff.patch`.
- `corrected/`: Corrected version (native button) (attempt 2): `sha.txt`, `command.txt`, `manifest-hash.txt`, `isolation-record.json`, `report/report.md`, `report/report.json`, `checker.log`, `diff.patch`.
- `run.json`, `events.jsonl`, `card.json`, `approval.json`: the controller record of the whole run.
- `index.json`: this index in machine-readable form.

The automated checks do not prove full accessibility, and the checker does not compare screenshots.
