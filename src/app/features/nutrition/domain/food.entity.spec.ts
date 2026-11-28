import { InvalidFoodInputError, createFood, foodNameKey, type Food } from './food.entity';

const input = (change: Partial<Omit<Food, 'nameKey'>> = {}): Omit<Food, 'nameKey'> => ({
  id: 'f1',
  name: 'Arroz blanco cocido',
  kcalPer100g: 130,
  proteinPer100g: 2.7,
  carbsPer100g: 28,
  fatPer100g: 0.3,
  updatedAt: 5,
  ...change,
});

describe('foodNameKey', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(foodNameKey('  Milanesa   de  Pollo ')).toBe('milanesa de pollo');
    expect(foodNameKey('Ñoquis')).toBe(foodNameKey('noquis'));
    expect(foodNameKey('Café')).toBe('cafe');
  });
});

describe('createFood', () => {
  it('keeps the values per 100 g and derives the name key', () => {
    expect(createFood(input({ name: '  Arroz   Blanco ' }))).toEqual({
      id: 'f1',
      name: 'Arroz Blanco',
      nameKey: 'arroz blanco',
      kcalPer100g: 130,
      proteinPer100g: 2.7,
      carbsPer100g: 28,
      fatPer100g: 0.3,
      updatedAt: 5,
    });
  });

  it('drops properties that are not part of a food', () => {
    const dirty = { ...input(), extra: 'x' } as Omit<Food, 'nameKey'>;
    expect(Object.keys(createFood(dirty)).sort()).toEqual(
      ['carbsPer100g', 'fatPer100g', 'id', 'kcalPer100g', 'name', 'nameKey', 'proteinPer100g', 'updatedAt'],
    );
  });

  it('accepts zeros (water has no calories)', () => {
    expect(() => createFood(input({ kcalPer100g: 0, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 0 }))).not.toThrow();
  });

  it.each([
    ['an empty name', { name: '   ' }, 'Alimento no válido: poné un nombre'],
    ['a name over 80 characters', { name: 'a'.repeat(81) }, 'Alimento no válido: el nombre admite hasta 80 caracteres'],
    ['a negative value', { kcalPer100g: -1 }, 'Alimento no válido: los valores no pueden ser negativos ni vacíos'],
    ['a non-finite value', { proteinPer100g: Number.NaN }, 'Alimento no válido: los valores no pueden ser negativos ni vacíos'],
    ['more than 900 kcal per 100 g', { kcalPer100g: 901 }, 'Alimento no válido: las calorías no pueden pasar de 900 cada 100 g'],
    ['macros over 100 g together', { proteinPer100g: 50, carbsPer100g: 40, fatPer100g: 20 }, 'Alimento no válido: proteína, carbohidratos y grasas no pueden sumar más de 100 g cada 100 g'],
    ['a bad updatedAt', { updatedAt: Number.NaN }, 'Alimento no válido: la fecha de actualización no es válida'],
    ['an empty id', { id: '' }, 'Alimento no válido: falta el id'],
  ])('rejects %s', (_label, change, message) => {
    expect(() => createFood(input(change))).toThrow(InvalidFoodInputError);
    expect(() => createFood(input(change))).toThrow(message);
  });
});
