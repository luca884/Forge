import {
  DEFAULT_PROTEIN_PER_KG,
  InvalidNutritionSettingsError,
  createNutritionSettings,
  type NutritionSettingsInput,
} from './nutrition-settings';

const input = (change: Partial<NutritionSettingsInput> = {}): NutritionSettingsInput => ({
  sex: 'male',
  birthDate: '1990-05-17',
  heightCm: 178,
  activityLevel: 'moderate',
  goal: 'maintain',
  updatedAt: 1793813400000,
  ...change,
});

describe('createNutritionSettings', () => {
  it('uses 1.8 g/kg of protein by default and leaves every override absent', () => {
    const settings = createNutritionSettings(input());
    expect(DEFAULT_PROTEIN_PER_KG).toBe(1.8);
    expect(settings).toEqual({ ...input(), proteinPerKg: 1.8 });
    expect(Object.keys(settings)).not.toContain('losePacePct');
    expect(Object.keys(settings)).not.toContain('kcalOverride');
  });

  it('keeps the pace when losing, the protein and each manual override', () => {
    const full = input({ goal: 'lose', losePacePct: 1, proteinPerKg: 2.2, kcalOverride: 2100, proteinOverrideG: 150, carbsOverrideG: 0, fatOverrideG: 60 });
    expect(createNutritionSettings(full)).toEqual(full);
  });

  it('drops the pace when the goal is not to lose, and ignores overrides set to undefined', () => {
    const settings = createNutritionSettings(input({ goal: 'gain', losePacePct: 1, kcalOverride: undefined }));
    expect(settings).toEqual({ ...input({ goal: 'gain' }), proteinPerKg: 1.8 });
    expect(Object.keys(settings)).not.toContain('losePacePct');
    expect(Object.keys(settings)).not.toContain('kcalOverride');
  });

  it('copies field by field: an extra property never reaches the record', () => {
    const settings = createNutritionSettings({ ...input(), extra: 'x' } as NutritionSettingsInput);
    expect(Object.keys(settings)).not.toContain('extra');
  });

  it.each<[string, Partial<NutritionSettingsInput> | Record<string, unknown>, string]>([
    ['an unknown sex', { sex: 'x' }, 'el sexo debe ser hombre o mujer'],
    ['an impossible birth date', { birthDate: '1990-02-30' }, 'la fecha de nacimiento debe ser un día AAAA-MM-DD desde 1900'],
    ['a birth date before 1900', { birthDate: '1899-12-31' }, 'la fecha de nacimiento debe ser un día AAAA-MM-DD desde 1900'],
    ['a height of 99 cm', { heightCm: 99 }, 'la altura debe estar entre 100 y 250 cm'],
    ['a height of 251 cm', { heightCm: 251 }, 'la altura debe estar entre 100 y 250 cm'],
    ['a non-finite height', { heightCm: NaN }, 'la altura debe estar entre 100 y 250 cm'],
    ['an unknown activity level', { activityLevel: 'extreme' }, 'el nivel de actividad no es válido'],
    ['an unknown goal', { goal: 'bulk' }, 'el objetivo debe ser bajar, mantener o ganar'],
    ['losing without a pace', { goal: 'lose' }, 'el ritmo para bajar debe ser 0,5 % o 1 % por semana'],
    ['a pace of 0.75', { goal: 'lose', losePacePct: 0.75 }, 'el ritmo para bajar debe ser 0,5 % o 1 % por semana'],
    ['protein of 1.59 g/kg', { proteinPerKg: 1.59 }, 'la proteína debe estar entre 1,6 y 2,2 g por kg'],
    ['protein of 2.21 g/kg', { proteinPerKg: 2.21 }, 'la proteína debe estar entre 1,6 y 2,2 g por kg'],
    ['zero calories', { kcalOverride: 0 }, 'las calorías pisadas deben ser mayores a 0 y de hasta 10000'],
    ['calories above 10000', { kcalOverride: 10001 }, 'las calorías pisadas deben ser mayores a 0 y de hasta 10000'],
    ['negative protein grams', { proteinOverrideG: -1 }, 'los gramos de proteína pisados deben estar entre 0 y 1000'],
    ['carbs above 1000 g', { carbsOverrideG: 1001 }, 'los gramos de carbohidratos pisados deben estar entre 0 y 1000'],
    ['fat as null', { fatOverrideG: null }, 'los gramos de grasa pisados deben estar entre 0 y 1000'],
    ['a bad update time', { updatedAt: NaN }, 'la fecha de actualización no es válida'],
  ])('rejects %s', (_case, change, reason) => {
    const attempt = () => createNutritionSettings(input(change as Partial<NutritionSettingsInput>));
    expect(attempt).toThrow(InvalidNutritionSettingsError);
    expect(attempt).toThrow(`Ajustes nutricionales no válidos: ${reason}`);
  });
});
