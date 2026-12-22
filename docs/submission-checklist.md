# Submission checklist

What the course asks for in the homework submission, and where each item lives in this repository. The requirements were re-read from the course pages on 2026-12-21: [assignment](https://koldovsky.github.io/2026-crash-course-software-factories/assignment.html) and [self-assessment checklist](https://koldovsky.github.io/2026-crash-course-software-factories/checklist.html). Re-read them before submitting: wording and the pull request template may change.

## Deliverables

| # | Course requirement | Where it is in this repository | Status |
| --- | --- | --- | --- |
| 1 | One pull request to `main` of the starter repository `koldovsky/2026-fwdays-software-factories-homework`, from a branch named `homework` of a fork. Title: `ДЗ · Ім’я Прізвище · Назва проєкту`. | Opened by the owner; the description draft is [pull-request.md](pull-request.md). | Owner action |
| 2 | Self-assessment `factory-assessment.md` in the repository root: for each of the 35 principles a score `0`, `1`, `2` or `н/з`, evidence for `1` and `2`, an explanation for `н/з`. | [../factory-assessment.md](../factory-assessment.md) | Written |
| 3 | A requirement and criteria recorded before the run. | [project-card.md](project-card.md) (the task card, Ukrainian) and `runs/run-20261222-120758-b510af/card.json`, `runs/run-20261222-120758-b510af/approval.json` (the approved card of the recorded run). | Present |
| 4 | Restricted executor permissions and a stop condition. | [isolation.md](isolation.md) (policy), [factory.md](factory.md) (attempt limit, budget, stop). | Present |
| 5 | An independent check the executor cannot rewrite. | `checker/` ([checker.md](checker.md)) and its read-only snapshot ([isolation.md](isolation.md)). | Present |
| 6 | A working result. | `src/button/`, `demo/` ([button.md](button.md)): an accessible button whose behaviour and accessibility the checker verifies ([checker.md](checker.md#checks)). | Present |
| 7 | Two outcomes under identical rules: a known defect is rejected for the expected reason, the fixed version passes the same check. | [demo.md](demo.md); `runs/run-20261222-120758-b510af/attempts/1/` and `runs/run-20261222-120758-b510af/attempts/2/`. | Present |
| 8 | ID or SHA of both versions, the commands and the results. | `runs/run-20261222-120758-b510af/demo.md` (SHA to verdict and commands), `runs/run-20261222-120758-b510af/attempts/*/sha.txt`, `runs/run-20261222-120758-b510af/attempts/*/report/`. | Present |
| 9 | A note that an environment failure is not a rejection by the rule. | `environment-error` status ([factory.md](factory.md)); the demo fails if a check ended as an environment error ([demo.md](demo.md)). | Present |
| 10 | Verification instructions that work without the chat history. | [README.md](README.md) and [demo.md](demo.md) ("Run it from a clean clone"). | Present; verified by task 3.3 |
| 11 | Video demo, a guideline of 1 to 3 minutes: the task, the factory run, the rejection on the defect, the working result. Attached as an MP4 or an HTTPS link in the "Відеодемо" section of the pull request. | Script: [video-script.md](video-script.md). The recording itself is made and uploaded by the owner. | Owner action |
| 12 | PR template: full first and last name, the confirmation box, a link to the implementation, the verification instructions and the evidence of both runs. | Draft text: [pull-request.md](pull-request.md). | Owner action |
| 13 | Public-safe content: no keys, private data or closed code. | `.factory/` and `runs/` are git-ignored except `runs/run-20261222-120758-b510af/`, whose local paths are replaced by `<repo>` and `<tmp>` (check before pushing, see below). | Check before pushing |

## Notes

- The course page for the starter repository mentions a PR template at `.github/pull_request_template.md` in the starter repository; this project has no `.github/` directory of its own.
- If the project already has its own repository, the course says it is enough to have `factory-assessment.md` in Git and give links in the pull request.
- After the PR opens, an automated reviewer (an LLM in GitHub Actions) reads the PR text, the self-assessment and excerpts of the changes. It does not run code and does not follow links, so evidence must be named in the PR text and in the assessment, and anything only in the video needs a timestamp.
- The course states no deadline on the assignment page.

## Before pushing

```
git status --short                       # nothing unexpected
git grep -n -i -E "api[_-]?key|secret|token|password" -- . ':!package-lock.json' ':!docs/submission-checklist.md'
```

Review the output by hand: words such as "secret" appear in documentation about isolation and are not leaks.
