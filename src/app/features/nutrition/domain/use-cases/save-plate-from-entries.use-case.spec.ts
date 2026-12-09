import { TestBed } from '@angular/core/testing';
import { FoodRepository } from '../food.repository';
import type { Food } from '../food.entity';
import type { MealEntry } from '../meal-entry.entity';
import { MealEntryNotFoundError, MealEntryRepository } from '../meal-entry.repository';
import { EntryFoodMissingError } from '../plate-errors';
import { DuplicateSavedPlateError, InvalidSavedPlateInputError } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';
import { SavePlateFromEntriesUseCase } from './save-plate-from-entries.use-case';
import { SaveSavedPlateUseCase } from './save-saved-plate.use-case';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'plate-id' }));

const NOW = 1793813400000;
const entry = (id: string, foodId: string | null, grams: number, change: Partial<MealEntry> = {}): MealEntry => ({
  id,
  day: '2026-11-28',
  meal: 'lunch',
  foodId,
  foodName: `Alimento ${foodId}`,
  grams,
  kcalPer100g: 100,
  proteinPer100g: 1,
  carbsPer100g: 1,
  fatPer100g: 1,
  updatedAt: 5,
  ...change,
});
const inCatalog = (id: string): Food => ({ id, name: `Alimento ${id}`, nameKey: id, kcalPer100g: 1, proteinPer100g: 1, carbsPer100g: 1, fatPer100g: 1, updatedAt: 1 });

describe('SavePlateFromEntriesUseCase', () => {
  const plates = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), list: jest.fn(), delete: jest.fn() };
  const foods = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), findByGtin: jest.fn(), list: jest.fn(), delete: jest.fn() };
  const meals = { save: jest.fn(), saveAll: jest.fn(), get: jest.fn(), delete: jest.fn(), listRange: jest.fn() };
  const stored: Record<string, MealEntry> = {};
  const run = (name: string, entryIds: string[]) => TestBed.inject(SavePlateFromEntriesUseCase).execute({ name, entryIds });

  beforeEach(() => {
    for (const fn of [...Object.values(plates), ...Object.values(foods), ...Object.values(meals)]) fn.mockReset().mockResolvedValue(undefined);
    plates.findByNameKey.mockResolvedValue(null);
    plates.save.mockImplementation(async (written) => written);
    Object.assign(stored, {
      m1: entry('m1', 'f1', 150),
      m2: entry('m2', 'f2', 120, { plate: { groupId: 'g1', name: 'Otro' } }),
      m3: entry('m3', 'f1', 50.2),
      m4: entry('m4', 'f1', 100.1),
      mx: entry('mx', 'gone', 10),
      mn: entry('mn', null, 10),
    });
    meals.get.mockImplementation(async (id: string) => stored[id] ?? null);
    foods.get.mockImplementation(async (id: string) => (['f1', 'f2'].includes(id) ? inCatalog(id) : null));
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [
        SavePlateFromEntriesUseCase,
        SaveSavedPlateUseCase,
        { provide: SavedPlateRepository, useValue: plates },
        { provide: FoodRepository, useValue: foods },
        { provide: MealEntryRepository, useValue: meals },
      ],
    });
  });

  it('saves a plate with the foods and grams of the entries, in the given order', async () => {
    const saved = await run(' Fideos  con pollo', ['m2', 'm1']);
    expect(saved).toEqual({
      id: 'plate-id',
      name: 'Fideos con pollo',
      nameKey: 'fideos con pollo',
      items: [{ foodId: 'f2', grams: 120 }, { foodId: 'f1', grams: 150 }],
      updatedAt: NOW,
    });
    expect(plates.save).toHaveBeenCalledWith(saved);
  });

  it('merges the same food by summing its grams, without float noise', async () => {
    const saved = await run('Plato', ['m1', 'm2', 'm3']);
    expect(saved.items).toEqual([{ foodId: 'f1', grams: 200.2 }, { foodId: 'f2', grams: 120 }]);
    expect((await run('Otro', ['m4', 'm3'])).items).toEqual([{ foodId: 'f1', grams: 150.3 }]);
  });

  it('sums the stored grams first and rounds once at the end', async () => {
    Object.assign(stored, { h1: entry('h1', 'f1', 0.125), h2: entry('h2', 'f1', 0.125) });
    expect((await run('Mínimo', ['h1', 'h2'])).items).toEqual([{ foodId: 'f1', grams: 0.25 }]);
  });

  it('names the entry whose food is no longer in the catalog and saves nothing', async () => {
    const attempt = run('Plato', ['m1', 'mx']);
    await expect(attempt).rejects.toThrow(new EntryFoodMissingError('Alimento gone'));
    await expect(attempt).rejects.toThrow('«Alimento gone» ya no está en el catálogo: no se puede guardar como plato.');
    expect(plates.save).not.toHaveBeenCalled();
  });

  it('treats an entry without a food id as missing from the catalog', async () => {
    await expect(run('Plato', ['mn'])).rejects.toThrow('«Alimento null» ya no está en el catálogo: no se puede guardar como plato.');
    expect(plates.save).not.toHaveBeenCalled();
  });

  it('rejects an unknown entry id and saves nothing', async () => {
    const attempt = run('Plato', ['m1', 'nope']);
    await expect(attempt).rejects.toThrow(new MealEntryNotFoundError());
    expect(plates.save).not.toHaveBeenCalled();
  });

  it('rejects an empty selection and a blank name, saving nothing', async () => {
    await expect(run('Plato', [])).rejects.toThrow(new InvalidSavedPlateInputError('agregá al menos un alimento'));
    await expect(run('   ', ['m1'])).rejects.toThrow(new InvalidSavedPlateInputError('poné un nombre'));
    expect(plates.save).not.toHaveBeenCalled();
  });

  it('rejects a name another plate already has, saving nothing', async () => {
    plates.findByNameKey.mockResolvedValue({ id: 'other', name: 'Plato', nameKey: 'plato', items: [], updatedAt: 1 });
    await expect(run('Plato', ['m1'])).rejects.toBeInstanceOf(DuplicateSavedPlateError);
    expect(plates.save).not.toHaveBeenCalled();
  });

  it('leaves the entries untouched', async () => {
    await run('Plato', ['m1', 'm2']);
    expect(meals.save).not.toHaveBeenCalled();
    expect(meals.saveAll).not.toHaveBeenCalled();
    expect(meals.delete).not.toHaveBeenCalled();
  });
});
