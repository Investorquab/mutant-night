export const VERSION = "0.0.0";

/**
 * Stryker-style mutation score as a percentage rounded to two decimals:
 * detected mutants (killed + timeout) over all counted mutants.
 * Returns 0 when there are no mutants.
 */
export function mutationScore(killed: number, survived: number, timeout: number, noCoverage: number): number {
  const total = killed + survived + timeout + noCoverage;
  if (total === 0) {
    return 0;
  }
  return Math.round(((killed + timeout) / total) * 10000) / 100;
}
