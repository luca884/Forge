import { formatTargetRows } from './day-targets-format';

const targets = { kcal: 2100, proteinG: 150, carbsG: 230, fatG: 65 } as Parameters<typeof formatTargetRows>[1];

describe('formatTargetRows', () => {
  it('splits what is left, the goal and the progress for a seeded day', () => {
    const rows = formatTargetRows({ kcal: 1671, protein: 118, carbs: 143, fat: 69 }, targets);
    expect(rows.map((r) => [r.label, r.used, r.goal, r.balance, r.amount, r.exceeded])).toEqual([
      ['Calorías', '1.671', 'de 2.100 kcal', 'Faltan 429 kcal', '429', false],
      ['Proteína', '118', 'de 150 g', 'Faltan 32 g', '32', false],
      ['Carbos', '143', 'de 230 g', 'Faltan 87 g', '87', false],
      ['Grasa', '69', 'de 65 g', '+4 g de más', '4', true],
    ]);
    expect(rows.map((r) => Math.round(r.percent * 10) / 10)).toEqual([79.6, 78.7, 62.2, 100]);
  });

  it('shows a met goal without an amount and an empty day at 0 %', () => {
    const met = formatTargetRows({ kcal: 2100, protein: 0, carbs: 0, fat: 0 }, targets)[0]!;
    expect([met.balance, met.amount, met.exceeded, met.percent]).toEqual(['Meta cumplida', '', false, 100]);
    expect(formatTargetRows({ kcal: 0, protein: 0, carbs: 0, fat: 0 }, targets)[0]!.percent).toBe(0);
  });
});
