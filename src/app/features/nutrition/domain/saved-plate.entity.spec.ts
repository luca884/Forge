import { MAX_MEAL_GRAMS } from './meal-entry.entity';
import {
  DuplicateSavedPlateError,
  InvalidSavedPlateInputError,
  MAX_PLATE_ITEMS,
  createSavedPlate,
  savedPlateNameKey,
  type SavedPlateInput,
} from './saved-plate.entity';

const input = (change: Partial<SavedPlateInput> = {}): SavedPlateInput => ({
  id: 'p1',
  name: 'Fideos con pollo',
  items: [
    { foodId: 'f1', grams: 150 },
    { foodId: 'f2', grams: 120 },
  ],
  updatedAt: 5,
  ...change,
});
const invalid = (reason: string) => new InvalidSavedPlateInputError(reason);

describe('createSavedPlate', () => {
  it('builds the plate with a name key and its items in order', () => {
    expect(createSavedPlate(input())).toEqual({
      id: 'p1',
      name: 'Fideos con pollo',
      nameKey: 'fideos con pollo',
      items: [
        { foodId: 'f1', grams: 150 },
        { foodId: 'f2', grams: 120 },
      ],
      updatedAt: 5,
    });
  });

  it('trims and collapses the name, and the key ignores case, accents and extra spaces', () => {
    const plate = createSavedPlate(input({ name: '  Ñoquis   Con  Salsa ' }));
    expect(plate.name).toBe('Ñoquis Con Salsa');
    expect(plate.nameKey).toBe('noquis con salsa');
    expect(savedPlateNameKey('NOQUIS con   salsa')).toBe(plate.nameKey);
  });

  it('keeps only the known fields of the plate and of each item', () => {
    const noisy = { ...input(), extra: 'x', items: [{ foodId: 'f1', grams: 10, note: 'y' }] } as unknown as SavedPlateInput;
    expect(createSavedPlate(noisy)).toEqual({ id: 'p1', name: 'Fideos con pollo', nameKey: 'fideos con pollo', items: [{ foodId: 'f1', grams: 10 }], updatedAt: 5 });
  });

  it('accepts the limits: an 80-character name, 30 items and the maximum grams', () => {
    const items = Array.from({ length: MAX_PLATE_ITEMS }, (_, i) => ({ foodId: `f${i}`, grams: MAX_MEAL_GRAMS }));
    expect(createSavedPlate(input({ name: 'a'.repeat(80), items })).items).toHaveLength(30);
  });

  it.each<[string, Partial<SavedPlateInput>, string]>([
    ['a missing id', { id: ' ' }, 'falta el id'],
    ['an empty name', { name: '   ' }, 'poné un nombre'],
    ['a name over 80 characters', { name: 'a'.repeat(81) }, 'el nombre admite hasta 80 caracteres'],
    ['no items', { items: [] }, 'agregá al menos un alimento'],
    ['more than 30 items', { items: Array.from({ length: 31 }, (_, i) => ({ foodId: `f${i}`, grams: 10 })) }, 'un plato admite hasta 30 alimentos'],
    ['an item without a food', { items: [{ foodId: '', grams: 10 }] }, 'cada alimento necesita su id'],
    ['zero grams', { items: [{ foodId: 'f1', grams: 0 }] }, `los gramos deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}`],
    ['negative grams', { items: [{ foodId: 'f1', grams: -5 }] }, `los gramos deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}`],
    ['grams over the limit', { items: [{ foodId: 'f1', grams: MAX_MEAL_GRAMS + 1 }] }, `los gramos deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}`],
    ['grams that are not a number', { items: [{ foodId: 'f1', grams: NaN }] }, `los gramos deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}`],
    ['the same food twice', { items: [{ foodId: 'f1', grams: 10 }, { foodId: 'f1', grams: 20 }] }, 'un alimento no puede repetirse en el plato'],
    ['a non-finite update time', { updatedAt: Infinity }, 'la fecha de actualización no es válida'],
  ])('rejects %s', (_case, change, reason) => {
    expect(() => createSavedPlate(input(change))).toThrow(invalid(reason));
  });

  it('words its errors in Spanish', () => {
    expect(() => createSavedPlate(input({ name: '' }))).toThrow('Plato no válido: poné un nombre');
    expect(new DuplicateSavedPlateError().message).toBe('Ya tenés un plato con ese nombre.');
  });
});
