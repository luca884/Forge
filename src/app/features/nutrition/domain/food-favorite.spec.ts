import { InvalidFoodInputError, createFood, type FoodInput } from './food.entity';

const input = (change: Partial<FoodInput> = {}): FoodInput => ({
  id: 'f1',
  name: 'Arroz blanco cocido',
  kcalPer100g: 130,
  proteinPer100g: 2.7,
  carbsPer100g: 28,
  fatPer100g: 0.3,
  updatedAt: 5,
  ...change,
});

describe('createFood favorite', () => {
  it('leaves the field out when the input does not name it', () => {
    expect('favorite' in createFood(input())).toBe(false);
    expect('favorite' in createFood(input({ favorite: undefined }))).toBe(false);
  });

  it('keeps an explicit true or false', () => {
    expect(createFood(input({ favorite: true })).favorite).toBe(true);
    expect(createFood(input({ favorite: false })).favorite).toBe(false);
  });

  it('rejects a favorite that is not a boolean', () => {
    const bad = input({ favorite: 'yes' as unknown as boolean });
    expect(() => createFood(bad)).toThrow(new InvalidFoodInputError('el favorito tiene que ser verdadero o falso'));
    expect(() => createFood(bad)).toThrow('Alimento no válido: el favorito tiene que ser verdadero o falso');
  });
});
