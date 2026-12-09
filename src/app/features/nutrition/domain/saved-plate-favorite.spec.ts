import { InvalidSavedPlateInputError, createSavedPlate, type SavedPlateInput } from './saved-plate.entity';

const input = (change: Partial<SavedPlateInput> = {}): SavedPlateInput => ({
  id: 'p1',
  name: 'Fideos con pollo',
  items: [{ foodId: 'f1', grams: 150 }],
  updatedAt: 5,
  ...change,
});

describe('createSavedPlate favorite', () => {
  it('leaves the field out when the input does not name it', () => {
    expect('favorite' in createSavedPlate(input())).toBe(false);
    expect('favorite' in createSavedPlate(input({ favorite: undefined }))).toBe(false);
  });

  it('keeps an explicit true or false', () => {
    expect(createSavedPlate(input({ favorite: true })).favorite).toBe(true);
    expect(createSavedPlate(input({ favorite: false })).favorite).toBe(false);
  });

  it('rejects a favorite that is not a boolean', () => {
    const bad = input({ favorite: 1 as unknown as boolean });
    expect(() => createSavedPlate(bad)).toThrow(new InvalidSavedPlateInputError('el favorito tiene que ser verdadero o falso'));
    expect(() => createSavedPlate(bad)).toThrow('Plato no válido: el favorito tiene que ser verdadero o falso');
  });
});
