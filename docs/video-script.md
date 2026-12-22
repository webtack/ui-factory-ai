# Video script

A script and shot list for the demo video: about 2 minutes 57 seconds, under the 3-minute limit of the course guideline (1 to 3 minutes). The script follows six steps (task and rules, control, control defect, corrected version, working component, acceptance) and adds the factory giving up on a seeded defect and a short look at a run of the real `claude` executor. The narration language is the owner's choice; the text below is the English source. At about 130 words per minute the narration is about 330 words, roughly 2 minutes 35 seconds of speech, and each row fits its time slot with room for the screen actions.

## Before recording

```
npm install && npx playwright install chromium
git fetch origin demo/defect:demo/defect   # only needed in a clone that lacks the branch
git status --short                          # must be clean
npm run demo -- --overwrite                 # prints the run directory, runs/<run-id>/; keep it for the recording
git restore evidence && git clean -fd evidence   # brings the committed record back
npm run factory -- serve --executor claude --budget 5   # the panel on http://127.0.0.1:4177/; make one run for step 8 (it spends the budget)
npm run factory -- serve --seed-defect --port 4179 --preview-port 4180   # second terminal, for step 7: press Create run and leave the card open
```

The second server injects the defect of `demo/defect` into every attempt (see [factory.md](factory.md#seeded-defect-mode)); its run takes only seconds, so it is started on camera. Every step 7 recording needs a new run.

Have open: `docs/checker.md`, `docs/factory.md`, `docs/isolation.md`, a terminal, `runs/<run-id>/demo.md`, the panel with the finished `claude` run, the panel with the demo run at `http://127.0.0.1:4177/#run=<run-id>`, the seeded card at `http://127.0.0.1:4179/`, the demo page at `http://localhost:5173/` (`npm run dev`).

Do not press **Accept** before recording: a run takes one decision only. To record step 6 again, make a new run with `npm run demo -- --overwrite`, then restore the committed record as shown above.

## Shot list

| Time | Step | Screen | Narration |
| --- | --- | --- | --- |
| 0:00 to 0:23 | 1. Task and rules | `docs/checker.md`: the checks; `docs/factory.md`: the limits | "The task is one accessible Save button. A good-looking component is not yet a correct one. The criteria are fixed before the run: Tab focus, Enter and Space, a disabled state. A run is limited to the first attempt plus two fixes, ten minutes, and a budget." |
| 0:23 to 0:45 | 2. Control and independence | `docs/isolation.md` (Mechanism list), then the terminal with `npm run isolation:verify` output or `runs/<run-id>/attempts/1/isolation-record.json` | "The executor does not change the checker. The checker is a read-only snapshot with a hash a human approved. The controller verifies it before and after the executor, and the controller, not the agent, commits. This is detection, not a full sandbox; limits are written down." |
| 0:45 to 1:13 | 3. The control defect | Terminal: `npm run demo -- --overwrite`, attempt 1 line; `runs/<run-id>/demo.md`; `runs/<run-id>/attempts/1/report/report.md` | "To prove the checker works we seed a defect: a div with a click handler. It looks like a button and reacts to the mouse. Here is its SHA, the command and the report: focus-reachable failed, the button cannot be reached with Tab. The defect is seeded by hand, not made by an agent." |
| 1:13 to 1:35 | 4. The corrected version | Same terminal: attempt 2 line and `Demo OK`; `runs/<run-id>/attempts/2/report/report.md` | "The corrected version is a native button. Different SHA, the same command, the same checker: the manifest hash is identical for both attempts. Every executed check passed. Screenshots are not compared, and the report states the limits of what it checked." |
| 1:35 to 1:55 | 5. The working component | Browser on the demo page: press `Tab` (focus ring), `Enter` (counter 1), `Space` (counter 2); the disabled button ignores a click | "In the browser: Tab focuses the button and shows a focus ring. Enter makes the counter one, Space makes it two. The disabled button ignores the click." |
| 1:55 to 2:22 | 6. Acceptance | The panel with the demo run: the progress table and the banner "Checks passed, awaiting human acceptance"; press **Accept**, the banner changes to "Accepted by a human"; then the `factory-assessment.md` limits section | "The run ends as passed, awaiting a human: checks passed does not mean accepted. Now I decide: I press Accept. This only records my decision, nothing is published. The self-assessment lists what is not done: no reviewer role, no container isolation, and automated checks do not prove full accessibility." |
| 2:22 to 2:42 | 7. The factory gives up | The second panel, `http://127.0.0.1:4179/`, on the prepared card with the `Seeded defect` label: press **Approve and run**; three failed attempts, then "Handed to a human" | "And if nothing gets fixed? Here I seed the same defect into every attempt, on purpose; it is not an agent mistake. Three attempts are rejected, the limit is reached, and the factory hands the run to a human." |
| 2:42 to 2:57 | 8. The real executor | The first panel: the finished `claude` run, its instruction and checks | "The runs so far used a scripted executor. This run used the real Claude executor: the same controller and checker, and it still waits for a human." |

## Timestamps for the assessment

The pull request reviewer cannot follow links and runs no code, so evidence that appears only in the video needs a time. After recording, put the real times of these moments into `factory-assessment.md` or the pull request text: the rejection (step 3), the same checker passing the corrected version (step 4), the human decision boundary (step 6).

## Dry read-through

Read the narration column aloud at a normal pace with a timer: all steps must end before 3:00. Only 3 seconds are spare, so keep the screen actions inside their slots. If the recording runs long, cut the `isolation:verify` output of step 2 first, then shorten step 1.
