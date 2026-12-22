# Design

## Context

See proposal.md. A human stop already ends whole process groups (`ProcessTracker.stopAll`, SIGTERM then SIGKILL after 2 s) and the controller skips later stages when `processes.isStopped`. Executor and checker both run through that tracker, and `npm run build` is a child of the checker. The panel derives the `handed-to-human` message from the last attempt's verdict and otherwise says the attempt limit was reached.

## Goals / Non-Goals

**Goals:** bound a run's wall-clock time with the existing stop mechanism.

**Non-Goals:** per-attempt or per-check limits, a countdown, a time limit display on the result screen, a change to the checker, re-recording `evidence/`.

## Decisions

- **One timer in the controller.** Started in `start()` once the process tracker exists, cleared in its `finally`. On expiry, unless the run is already stopped: set a flag, log `time-limit-reached`, call `stopAll()`. A separate timeout on each process (alternative) would limit attempts, not the run.
- **Own state event `time-limit`** (`executing`, `checking`, `rejected` -> `handed-to-human`), so the history does not look like a human stop. The reason is written to `run.note`, as for `no-changes`.
- **Attempt verdict `stopped`.** It reuses the existing union. In a `handed-to-human` run it can only mean the time limit, so the panel uses it to show `run.note`.
- **Precedence.** Isolation violation, then time limit; a human stop that came first keeps `stopped`. The timer does nothing when the tracker is already stopped. A result not yet processed at expiry is discarded.
- **Setting `timeLimitSeconds`** (default 600), CLI `--time-limit <seconds>`. Seconds, not minutes, so tests and a demonstration can use about one second. Stored as `limits.timeLimitSeconds`, optional when reading old records. As with `maxFixAttempts`, the configuration of the running service applies; `start()` writes the applied value into the run's limits, so the record and the panel show what is enforced.
- **Run time in the panel.** A line on the run screen, `Run time: 3 min 5 s of 10 min`, counted from the `run-started` event (logged when the timer starts), so a reload does not restart it. Nothing is shown for a run without a recorded limit.

## Risks / Trade-offs

- [A slow but healthy `claude` run is cut off] -> the default is far above recorded attempts (at most 18 s) and is configurable.
- [An executor that is not a tracked process cannot be interrupted] -> both real executors are either tracked processes or immediate (`stub`); the test executor uses the tracker.
- [A browser started by the checker could outlive its parent] -> same behaviour as the existing stop; not addressed here.
- [The timer cannot fire during synchronous work such as workspace creation] -> it fires at the next await; the overshoot is seconds at most.
