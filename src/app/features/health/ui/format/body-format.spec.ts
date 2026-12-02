import { formatBodyWeight, formatCm, formatDayShort, formatWeightChange, formatWeightValue, kgToWeight } from './body-format';

describe('body format', () => {
  it('shows a weight in the profile unit with one decimal', () => {
    expect(formatWeightValue(181.66, 'lb')).toBe('181,7 lb');
    expect(formatBodyWeight(82.4, 'kg')).toBe('82,4 kg');
    expect(formatBodyWeight(80, 'kg')).toBe('80 kg');
    expect(formatBodyWeight(82.4, 'lb')).toBe('181,7 lb');
    expect(formatBodyWeight(null, 'kg')).toBe('—');
  });

  it('converts kg to the display unit without rounding', () => {
    expect(kgToWeight(82.4, 'kg')).toBe(82.4);
    expect(kgToWeight(82.4, 'lb')).toBeCloseTo(181.660688, 6);
  });

  it('shows centimeters with up to one decimal', () => {
    expect(formatCm(84)).toBe('84 cm');
    expect(formatCm(38.56)).toBe('38,6 cm');
    expect(formatCm(null)).toBe('—');
  });

  it('shows a day id as day and short month', () => {
    expect(formatDayShort('2026-11-28')).toBe('28 nov');
    expect(formatDayShort('2026-01-05')).toBe('5 ene');
  });

  it('shows the weight change with its sign in the profile unit', () => {
    expect(formatWeightChange(-0.6, 'kg')).toBe('−0,6 kg');
    expect(formatWeightChange(1.25, 'kg')).toBe('+1,3 kg');
    expect(formatWeightChange(0, 'kg')).toBe('0 kg');
    expect(formatWeightChange(0.02, 'kg')).toBe('0 kg');
    expect(formatWeightChange(-1, 'lb')).toBe('−2,2 lb');
  });
});
