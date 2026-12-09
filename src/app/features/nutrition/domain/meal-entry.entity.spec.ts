import {
  InvalidMealEntryInputError,
  MEALS,
  createMealEntry,
  nutrientsOf,
  totalNutrients,
  type MealEntry,
} from './meal-entry.entity';

const entry = (change: Partial<MealEntry> = {}): MealEntry => ({
  id: 'm1',
  day: '2026-11-28',
  meal: 'lunch',
  foodId: 'f1',
  foodName: 'Arroz blanco cocido',
  grams: 50,
  kcalPer100g: 130,
  proteinPer100g: 2.7,
  carbsPer100g: 28,
  fatPer100g: 0.3,
  updatedAt: 5,
  ...change,
});

describe('MEALS', () => {
  it('lists the moments of the day in order', () => {
    expect(MEALS).toEqual(['breakfast', 'lunch', 'teaTime', 'dinner', 'snack']);
  });
});

describe('nutrientsOf', () => {
  it('scales the values per 100 g by the grams eaten', () => {
    expect(nutrientsOf(entry())).toEqual({ kcal: 65, protein: 1.4, carbs: 14, fat: 0.2 });
  });

  it('handles 100 g of chicken as the values per 100 g', () => {
    const chicken = entry({ grams: 100, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 });
    expect(nutrientsOf(chicken)).toEqual({ kcal: 165, protein: 31, carbs: 0, fat: 3.6 });
  });

  it('rounds to one decimal', () => {
    expect(nutrientsOf(entry({ grams: 33, kcalPer100g: 100, proteinPer100g: 10, carbsPer100g: 0, fatPer100g: 0 }))).toEqual({
      kcal: 33,
      protein: 3.3,
      carbs: 0,
      fat: 0,
    });
    expect(nutrientsOf(entry({ grams: 7, kcalPer100g: 130, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 0 })).kcal).toBe(9.1);
  });
});

describe('totalNutrients', () => {
  it('adds up the entries and is zero for none', () => {
    const chicken = entry({ id: 'm2', grams: 100, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 });
    expect(totalNutrients([entry(), chicken])).toEqual({ kcal: 230, protein: 32.4, carbs: 14, fat: 3.8 });
    expect(totalNutrients([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe('createMealEntry', () => {
  it('keeps a copy of the food values and drops extra properties', () => {
    const dirty = { ...entry({ foodId: null }), extra: 'x' } as MealEntry;
    const created = createMealEntry(dirty);
    expect(created).toEqual(entry({ foodId: null }));
    expect(Object.keys(created).sort()).toEqual(Object.keys(entry()).sort());
  });

  it.each([
    ['a missing id', { id: '' }, 'Comida no válida: falta el id'],
    ['a bad day', { day: '2026-02-30' }, 'Comida no válida: el día debe ser AAAA-MM-DD'],
    ['an unknown moment', { meal: 'brunch' as never }, 'Comida no válida: momento del día desconocido'],
    ['an empty food name', { foodName: ' ' }, 'Comida no válida: falta el nombre del alimento'],
    ['zero grams', { grams: 0 }, 'Comida no válida: los gramos deben ser mayores a 0 y de hasta 10000'],
    ['too many grams', { grams: 10001 }, 'Comida no válida: los gramos deben ser mayores a 0 y de hasta 10000'],
    ['non-finite grams', { grams: Number.NaN }, 'Comida no válida: los gramos deben ser mayores a 0 y de hasta 10000'],
    ['a negative value', { fatPer100g: -1 }, 'Comida no válida: los valores no pueden ser negativos ni vacíos'],
    ['a bad updatedAt', { updatedAt: Number.NaN }, 'Comida no válida: la fecha de actualización no es válida'],
  ])('rejects %s', (_label, change, message) => {
    expect(() => createMealEntry(entry(change))).toThrow(InvalidMealEntryInputError);
    expect(() => createMealEntry(entry(change))).toThrow(message);
  });
});

describe('createMealEntry with a plate group', () => {
  it('leaves an entry without a plate exactly as before', () => {
    expect('plate' in createMealEntry(entry())).toBe(false);
  });

  it('keeps the group id and the plate name copied at log time', () => {
    const created = createMealEntry(entry({ plate: { groupId: 'g1', name: '  Fideos con pollo ' } }));
    expect(created.plate).toEqual({ groupId: 'g1', name: 'Fideos con pollo' });
  });

  it('keeps only the known fields of the group', () => {
    const noisy = entry({ plate: { groupId: 'g1', name: 'Plato', extra: 1 } as unknown as MealEntry['plate'] });
    expect(createMealEntry(noisy).plate).toEqual({ groupId: 'g1', name: 'Plato' });
  });

  it.each<[string, unknown]>([
    ['an empty group id', { groupId: '', name: 'Plato' }],
    ['an empty name', { groupId: 'g1', name: '  ' }],
    ['a name over 80 characters', { groupId: 'g1', name: 'a'.repeat(81) }],
    ['a group that is not an object', 'g1'],
    ['a null group', null],
  ])('rejects %s', (_case, plate) => {
    expect(() => createMealEntry(entry({ plate: plate as MealEntry['plate'] }))).toThrow(InvalidMealEntryInputError);
  });
});
