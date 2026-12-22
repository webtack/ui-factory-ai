import type { Attempt, Run } from './api.ts';

/** An amount in US dollars; a positive amount that would round to zero is not shown as zero. */
const usd = (value: number): string => (value > 0 && value < 0.005 ? 'less than $0.01' : `$${value.toFixed(2)}`);

/** The cost of one attempt in words. An attempt without a record is unknown, never zero. */
function attemptCost(attempt: Attempt, running: boolean): string {
  const usage = attempt.usage;
  if (usage?.status === 'reported') return `about ${usd(usage.costUsd)}`;
  if (usage?.status === 'no-model') return 'no model was called';
  return running ? 'unknown until the executor finishes' : 'unknown';
}

/**
 * The total next to the budget: "at least" while any attempt's cost is unknown. A run with a budget of
 * zero (the stub) has no budget to name.
 */
function total(attempts: Attempt[], budgetUsd: number): string {
  const budget = budgetUsd > 0 ? usd(budgetUsd) : null;
  const note = budget ? ` (budget ${budget})` : '';
  if (attempts.length === 0) return `No attempt yet${note}.`;
  if (attempts.every((a) => a.usage?.status === 'no-model')) return `No model was called${note}.`;
  const reported = attempts.flatMap((a) => (a.usage?.status === 'reported' ? [a.usage.costUsd] : []));
  if (reported.length === 0) return `Total: unknown${note}.`;
  const sum = usd(reported.reduce((x, y) => x + y, 0));
  const unknown = attempts.some((a) => !a.usage || a.usage.status === 'unknown');
  return `Total: ${unknown ? 'at least' : 'about'} ${sum}${budget ? ` of the ${budget} budget` : ''}.`;
}

/**
 * What the run's attempts cost, per attempt and in total, next to the run budget when the run has one.
 * The amounts are the executor's own estimate and are marked as one.
 *
 * @example
 * <CostSummary run={run} />
 */
export function CostSummary({ run }: { run: Run }) {
  const attempts = [...run.attempts].sort((a, b) => a.number - b.number);
  const latest = attempts.at(-1)?.number;
  return (
    <>
      <h3 id="cost-h">Cost (estimate)</h3>
      {attempts.length > 0 && (
        <ul aria-labelledby="cost-h">
          {attempts.map((a) => <li key={a.number}>Attempt {a.number}: {attemptCost(a, run.status === 'executing' && a.number === latest)}</li>)}
        </ul>
      )}
      <p data-testid="cost-total">{total(attempts, run.limits.budgetUsd)}</p>
      <p>The amounts are the executor's estimate at list prices, not a bill.</p>
    </>
  );
}
