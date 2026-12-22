/**
 * States that the defect of a run (or of every run this server starts) was injected on purpose, so that a
 * seeded failure cannot be taken for a real one.
 *
 * @example
 * {run.seededDefect && <SeededDefectLabel />}
 */
export function SeededDefectLabel() {
  return (
    <p className="notice warn" data-testid="seeded-defect">
      <strong>Seeded defect.</strong> The defect is injected on purpose; it is not an agent mistake.
    </p>
  );
}
