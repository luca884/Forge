/** Body-composition report (5 Kerr masses). `date` is 'YYYY-MM-DD'. */
export interface CompositionReport {
  readonly date: string;
  readonly adiposeKg: number;
  readonly muscleKg: number;
  readonly boneKg: number;
  readonly residualKg: number;
  readonly skinKg: number;
}

export type CompositionMasses = Omit<CompositionReport, 'date'>;

export interface CompositionPercentages {
  readonly totalKg: number;
  readonly adipose: number;
  readonly muscle: number;
  readonly bone: number;
  readonly residual: number;
  readonly skin: number;
}

/** Rounds to `decimals` places; `+ 0` turns -0 into 0. */
function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor + 0;
}

/**
 * Total kg (sum of the 5 masses, rounded to 2 decimals) and each mass as a
 * percentage of that sum, rounded to 1 decimal. Zero total yields all zeros.
 */
export function compositionPercentages(report: CompositionMasses): CompositionPercentages {
  const sum =
    report.adiposeKg + report.muscleKg + report.boneKg + report.residualKg + report.skinKg;
  const pct = (kg: number): number => (sum === 0 ? 0 : round((kg / sum) * 100, 1));
  return {
    totalKg: round(sum, 2),
    adipose: pct(report.adiposeKg),
    muscle: pct(report.muscleKg),
    bone: pct(report.boneKg),
    residual: pct(report.residualKg),
    skin: pct(report.skinKg),
  };
}

/** Reports ordered by date ascending (new array; ISO dates sort lexicographically). */
export function sortReportsByDate(reports: readonly CompositionReport[]): CompositionReport[] {
  return [...reports].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Kg difference per mass (2 decimals) between the report on `date` and the most
 * recent report with an earlier date. Null when there is no report on `date` or
 * no earlier one.
 */
export function compositionDifference(
  reports: readonly CompositionReport[],
  date: string,
): CompositionMasses | null {
  const sorted = sortReportsByDate(reports);
  const index = sorted.findIndex((report) => report.date === date);
  const current = sorted[index];
  const previous = sorted[index - 1];
  if (!current || !previous) return null;
  return {
    adiposeKg: round(current.adiposeKg - previous.adiposeKg, 2),
    muscleKg: round(current.muscleKg - previous.muscleKg, 2),
    boneKg: round(current.boneKg - previous.boneKg, 2),
    residualKg: round(current.residualKg - previous.residualKg, 2),
    skinKg: round(current.skinKg - previous.skinKg, 2),
  };
}
