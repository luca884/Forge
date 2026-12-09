import {
  compositionDifference,
  compositionPercentages,
  sortReportsByDate,
  type CompositionReport,
} from './composition';

const APRIL: CompositionReport = {
  date: '2025-04-15',
  adiposeKg: 19,
  muscleKg: 40.5,
  boneKg: 8,
  residualKg: 7.9,
  skinKg: 3.9,
};
const JANUARY: CompositionReport = {
  date: '2025-01-15',
  adiposeKg: 20,
  muscleKg: 40,
  boneKg: 8,
  residualKg: 8,
  skinKg: 4,
};
const OCTOBER: CompositionReport = {
  date: '2024-10-20',
  adiposeKg: 21,
  muscleKg: 39,
  boneKg: 8,
  residualKg: 8.1,
  skinKg: 4.1,
};

describe('compositionPercentages', () => {
  it('returns the total of the 5 masses (2 decimals) and each mass as % of that sum (1 decimal)', () => {
    expect(compositionPercentages(APRIL)).toEqual({
      totalKg: 79.3,
      adipose: 24,
      muscle: 51.1,
      bone: 10.1,
      residual: 10,
      skin: 4.9,
    });
  });

  it('returns zeros when every mass is zero', () => {
    const empty = { ...APRIL, adiposeKg: 0, muscleKg: 0, boneKg: 0, residualKg: 0, skinKg: 0 };
    expect(compositionPercentages(empty)).toEqual({
      totalKg: 0,
      adipose: 0,
      muscle: 0,
      bone: 0,
      residual: 0,
      skin: 0,
    });
  });
});

describe('compositionDifference', () => {
  it('compares against the most recent earlier report, whatever the list order', () => {
    // The entered masses are subtracted and the result is rounded to 2 decimals.
    const expected = { adiposeKg: -1, muscleKg: 0.5, boneKg: 0, residualKg: -0.1, skinKg: -0.1 };
    expect(compositionDifference([OCTOBER, APRIL, JANUARY], '2025-04-15')).toEqual(expected);
    expect(compositionDifference([JANUARY, OCTOBER, APRIL], '2025-04-15')).toEqual(expected);
  });

  it('returns null for the oldest report', () => {
    expect(compositionDifference([APRIL, JANUARY, OCTOBER], '2024-10-20')).toBeNull();
  });

  it('returns null when no report has that date', () => {
    expect(compositionDifference([APRIL, JANUARY], '2026-01-01')).toBeNull();
  });
});

describe('sortReportsByDate', () => {
  it('returns a new list ordered by date ascending and leaves the input untouched', () => {
    const input = [APRIL, OCTOBER, JANUARY];
    expect(sortReportsByDate(input)).toEqual([OCTOBER, JANUARY, APRIL]);
    expect(input).toEqual([APRIL, OCTOBER, JANUARY]);
  });
});
