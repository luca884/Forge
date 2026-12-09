import { calculateNutritionTargets } from './calculate-nutrition-targets';
import type { NutritionTargetsInput } from './nutrition-targets.model';

const TODAY = '2025-06-15';

const male = (change: Partial<NutritionTargetsInput> = {}): NutritionTargetsInput => ({
  sex: 'male',
  birthDate: '1995-06-15', // 30 años justos
  heightCm: 180,
  activityLevel: 'moderate',
  goal: 'maintain',
  losePacePct: 0.5,
  proteinPerKg: 1.8,
  weightKg: 80,
  today: TODAY,
  ...change,
});

describe('calculateNutritionTargets', () => {
  it('male 80 kg, 180 cm, 30 años, moderate, maintain', () => {
    // reposo 800 + 1125 − 150 + 5 = 1780; × 1,55 = 2759; grasa 2759 × 0,25 / 9 = 76,6; carbos (2759 − 576 − 689,75) / 4 = 373,3
    const r = calculateNutritionTargets(male());
    expect(r.restingKcal).toBe(1780);
    expect(r.maintenanceKcal).toBe(2759);
    expect(r.calculated).toEqual({ kcal: 2759, proteinG: 144, carbsG: 373, fatG: 77 });
    expect(r.effective).toEqual(r.calculated);
  });

  it('female 60 kg, 165 cm, 28 años, light, lose 0.5 %', () => {
    // reposo 600 + 1031,25 − 140 − 161 = 1330,25; × 1,375 = 1829,09; déficit 60 × 0,005 × 7700 / 7 = 330
    const r = calculateNutritionTargets({
      sex: 'female',
      birthDate: '1997-03-01',
      heightCm: 165,
      activityLevel: 'light',
      goal: 'lose',
      losePacePct: 0.5,
      proteinPerKg: 1.8,
      weightKg: 60,
      today: TODAY,
    });
    expect(r.restingKcal).toBe(1330);
    expect(r.maintenanceKcal).toBe(1829);
    expect(r.calculated).toEqual({ kcal: 1499, proteinG: 108, carbsG: 173, fatG: 42 });
  });

  it('lose 1 % takes twice the deficit: 80 kg → 880 kcal', () => {
    const r = calculateNutritionTargets(male({ goal: 'lose', losePacePct: 1 }));
    expect(r.calculated.kcal).toBe(1879);
  });

  it('gain adds 250 kcal to maintenance', () => {
    const r = calculateNutritionTargets(male({ goal: 'gain' }));
    expect(r.maintenanceKcal).toBe(2759);
    expect(r.calculated).toEqual({ kcal: 3009, proteinG: 144, carbsG: 420, fatG: 84 });
  });

  it.each([
    ['sedentary', 2136],
    ['light', 2448],
    ['moderate', 2759],
    ['high', 3071],
    ['very_high', 3382],
  ] as const)('activity %s multiplies resting 1780 → %i', (activityLevel, expected) => {
    expect(calculateNutritionTargets(male({ activityLevel })).maintenanceKcal).toBe(expected);
  });

  it('uses the protein per kg chosen', () => {
    expect(calculateNutritionTargets(male({ proteinPerKg: 2.2 })).calculated.proteinG).toBe(176);
  });

  it('counts age in whole years across the birthday', () => {
    const onBirthday = calculateNutritionTargets(male({ birthDate: '1995-06-15' }));
    const dayBefore = calculateNutritionTargets(male({ birthDate: '1995-06-16' }));
    expect(onBirthday.restingKcal).toBe(1780); // 30
    expect(dayBefore.restingKcal).toBe(1785); // 29
  });

  it('clamps carbs at 0 when protein and fat already exceed the kcal', () => {
    const r = calculateNutritionTargets({
      sex: 'female',
      birthDate: '1945-01-01',
      heightCm: 150,
      activityLevel: 'sedentary',
      goal: 'lose',
      losePacePct: 1,
      proteinPerKg: 2.2,
      weightKg: 120,
      today: TODAY,
    });
    expect(r.calculated).toEqual({ kcal: 572, proteinG: 264, carbsG: 0, fatG: 16 });
  });

  it('each override wins on its own field and the calculated stays as reference', () => {
    const r = calculateNutritionTargets(male({ overrides: { kcal: 2500, carbsG: 300 } }));
    expect(r.calculated).toEqual({ kcal: 2759, proteinG: 144, carbsG: 373, fatG: 77 });
    expect(r.effective).toEqual({ kcal: 2500, proteinG: 144, carbsG: 300, fatG: 77 });
    const all = calculateNutritionTargets(
      male({ overrides: { kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 } }),
    );
    expect(all.effective).toEqual({ kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 });
  });

  it('an override of 0 still wins', () => {
    expect(calculateNutritionTargets(male({ overrides: { carbsG: 0 } })).effective.carbsG).toBe(0);
  });
});
