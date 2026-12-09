import { calculateNutritionTargets } from './calculate-nutrition-targets';
import {
  InvalidNutritionProfileError,
  MissingWeightError,
  type NutritionTargetsInput,
} from './nutrition-targets.model';

const input = (change: Partial<NutritionTargetsInput> = {}): NutritionTargetsInput => ({
  sex: 'male',
  birthDate: '1995-06-15',
  heightCm: 180,
  activityLevel: 'moderate',
  goal: 'maintain',
  losePacePct: 0.5,
  proteinPerKg: 1.8,
  weightKg: 80,
  today: '2025-06-15',
  ...change,
});

const prefix = 'Datos no válidos para calcular las metas: ';

describe('calculateNutritionTargets errors', () => {
  it.each([[undefined], [null]])('throws MissingWeightError when weight is %s', (weightKg) => {
    const run = () => calculateNutritionTargets(input({ weightKg }));
    expect(run).toThrow(MissingWeightError);
    expect(run).toThrow('Registrá tu peso para calcular las metas.');
  });

  it.each([
    [{ weightKg: 0 }, 'el peso no es válido'],
    [{ weightKg: Number.NaN }, 'el peso no es válido'],
    [{ heightCm: 99 }, 'la altura debe estar entre 100 y 250 cm'],
    [{ heightCm: 251 }, 'la altura debe estar entre 100 y 250 cm'],
    [{ heightCm: Number.NaN }, 'la altura debe estar entre 100 y 250 cm'],
    [{ birthDate: '1915-06-15' }, 'la edad debe estar entre 10 y 100 años'],
    [{ birthDate: '2016-06-16' }, 'la edad debe estar entre 10 y 100 años'],
    [{ birthDate: '2026-01-01' }, 'la fecha de nacimiento es posterior a hoy'],
    [{ birthDate: '15/06/1995' }, 'la fecha de nacimiento no es válida'],
    [{ birthDate: '1995-02-30' }, 'la fecha de nacimiento no es válida'],
    [{ proteinPerKg: 1.5 }, 'la proteína debe estar entre 1,6 y 2,2 g/kg'],
    [{ proteinPerKg: 2.3 }, 'la proteína debe estar entre 1,6 y 2,2 g/kg'],
  ] as [Partial<NutritionTargetsInput>, string][])('rejects %j', (change, reason) => {
    const run = () => calculateNutritionTargets(input(change));
    expect(run).toThrow(InvalidNutritionProfileError);
    expect(run).toThrow(prefix + reason);
  });

  it('accepts the edges of every range', () => {
    expect(() =>
      calculateNutritionTargets(input({ heightCm: 100, proteinPerKg: 1.6 })),
    ).not.toThrow();
    expect(() =>
      calculateNutritionTargets(input({ heightCm: 250, proteinPerKg: 2.2 })),
    ).not.toThrow();
    expect(() => calculateNutritionTargets(input({ birthDate: '2015-06-15' }))).not.toThrow(); // 10
    expect(() => calculateNutritionTargets(input({ birthDate: '1925-06-15' }))).not.toThrow(); // 100
  });
});
