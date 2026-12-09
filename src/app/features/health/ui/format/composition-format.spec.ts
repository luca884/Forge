import { formatMassChange, formatMassKg, formatMassPercent, formatReportDate, formatSkinfolds } from './composition-format';

describe('composition-format', () => {
  it('writes a mass in kg with two decimals and a comma', () => {
    expect(formatMassKg(19.25)).toBe('19,25 kg');
    expect(formatMassKg(8)).toBe('8,00 kg');
    expect(formatMassKg(79.3)).toBe('79,30 kg');
  });

  it('writes a percentage with one decimal and a comma', () => {
    expect(formatMassPercent(24)).toBe('24,0 %');
    expect(formatMassPercent(10)).toBe('10,0 %');
  });

  it('writes the difference with its sign, a real minus and two decimals', () => {
    expect(formatMassChange(-1.25)).toBe('\u22121,25 kg');
    expect(formatMassChange(0.5)).toBe('+0,50 kg');
    expect(formatMassChange(0)).toBe('0,00 kg');
  });

  it('writes the sum of skinfolds in mm', () => {
    expect(formatSkinfolds(87.5)).toBe('87,5 mm');
    expect(formatSkinfolds(88)).toBe('88 mm');
  });

  it('writes the report date with its year', () => {
    expect(formatReportDate('2025-01-15')).toBe('15 ene 2025');
  });
});
