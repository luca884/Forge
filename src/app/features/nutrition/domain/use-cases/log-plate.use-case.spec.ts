import { TestBed } from '@angular/core/testing';
import { FoodRepository } from '../food.repository';
import type { Food } from '../food.entity';
import { InvalidMealEntryInputError, type MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import { PlateFoodMissingError, InvalidPlateLogError, SavedPlateNotFoundError } from '../plate-errors';
import type { SavedPlate } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';
import { LogMealUseCase } from './log-meal.use-case';
import { LogPlateUseCase } from './log-plate.use-case';

let counter = 0;
jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => `id-${++counter}` }));

const NOW = 1793813400000;
const food = (id: string, change: Partial<Food> = {}): Food => ({
  id,
  name: `Alimento ${id}`,
  nameKey: `alimento ${id}`,
  kcalPer100g: 350,
  proteinPer100g: 12,
  carbsPer100g: 70,
  fatPer100g: 1.5,
  updatedAt: 5,
  ...change,
});
const plate: SavedPlate = {
  id: 'p1',
  name: ' Fideos con pollo ',
  nameKey: 'fideos con pollo',
  items: [{ foodId: 'f1', grams: 150 }, { foodId: 'f2', grams: 120 }],
  updatedAt: 5,
};

describe('LogPlateUseCase', () => {
  const plates = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), list: jest.fn(), delete: jest.fn() };
  const foods = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), findByGtin: jest.fn(), list: jest.fn(), delete: jest.fn() };
  const meals = { save: jest.fn(), saveAll: jest.fn(), get: jest.fn(), delete: jest.fn(), listRange: jest.fn() };
  const arroz = food('f1');
  const catalog = [arroz, food('f2', { kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 })];
  const run = (input: Partial<Parameters<LogPlateUseCase['execute']>[0]> = {}) =>
    TestBed.inject(LogPlateUseCase).execute({ plateId: 'p1', day: '2026-11-28', meal: 'lunch', ...input });

  beforeEach(() => {
    counter = 0;
    for (const fn of [...Object.values(plates), ...Object.values(foods), ...Object.values(meals)]) fn.mockReset().mockResolvedValue(undefined);
    plates.get.mockResolvedValue(plate);
    foods.list.mockResolvedValue(catalog);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [
        LogPlateUseCase,
        LogMealUseCase,
        { provide: SavedPlateRepository, useValue: plates },
        { provide: FoodRepository, useValue: foods },
        { provide: MealEntryRepository, useValue: meals },
      ],
    });
  });

  const expected = (id: string, foodId: string, grams: number, per100: Partial<MealEntry>): MealEntry => ({
    id,
    day: '2026-11-28',
    meal: 'lunch',
    foodId,
    foodName: `Alimento ${foodId}`,
    grams,
    kcalPer100g: 350,
    proteinPer100g: 12,
    carbsPer100g: 70,
    fatPer100g: 1.5,
    plate: { groupId: 'id-1', name: 'Fideos con pollo' },
    updatedAt: NOW,
    ...per100,
  });
  const chickenValues = { kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 };

  it('logs one entry per item with the food snapshot, one shared group, in a single write', async () => {
    const entries = await run();
    // Cada ingrediente avanza 1 ms su updatedAt: el día los lista en el orden del plato.
    expect(entries).toEqual([expected('id-2', 'f1', 150, {}), expected('id-3', 'f2', 120, { ...chickenValues, updatedAt: NOW + 1 })]);
    expect(meals.saveAll).toHaveBeenCalledTimes(1);
    expect(meals.saveAll).toHaveBeenCalledWith(entries);
    expect(meals.save).not.toHaveBeenCalled();
  });

  it('builds each entry exactly like logging that food alone, plus the plate group', async () => {
    const first = (await run())[0] as MealEntry;
    const single = await TestBed.inject(LogMealUseCase).execute({ food: arroz, day: '2026-11-28', meal: 'lunch', grams: 150 });
    expect(first).toEqual({ ...single, id: first.id, plate: { groupId: 'id-1', name: 'Fideos con pollo' } });
  });

  it('scales every item by the factor', async () => {
    const entries = await run({ factor: 0.5 });
    expect(entries.map((e) => e.grams)).toEqual([75, 60]);
    expect(entries.every((e) => e.plate?.groupId === 'id-1')).toBe(true);
    expect((await run({ factor: 1.5 })).map((e) => e.grams)).toEqual([225, 180]);
  });

  it('uses the explicit grams for the items given and the plate grams for the rest', async () => {
    const entries = await run({ grams: { f2: 90 } });
    expect(entries.map((e) => [e.foodId, e.grams])).toEqual([['f1', 150], ['f2', 90]]);
    const scaled = await run({ factor: 2, grams: { f1: 40 } });
    expect(scaled.map((e) => e.grams)).toEqual([40, 240]);
  });

  it('gives a different group to each logging of the same plate', async () => {
    const a = await run();
    const b = await run();
    expect(a[0]?.plate?.groupId).not.toBe(b[0]?.plate?.groupId);
  });

  it('rejects a plate that does not exist and writes nothing', async () => {
    plates.get.mockResolvedValue(null);
    await expect(run()).rejects.toThrow(new SavedPlateNotFoundError());
    await expect(run()).rejects.toThrow('No existe ese plato.');
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it('rejects when an item food left the catalog and writes nothing', async () => {
    foods.list.mockResolvedValue([arroz]);
    const attempt = run();
    await expect(attempt).rejects.toThrow(new PlateFoodMissingError('Fideos con pollo'));
    await expect(attempt).rejects.toThrow('Al plato «Fideos con pollo» le falta un alimento que ya no está en el catálogo: editá el plato.');
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 10.5])('rejects the factor %p before reading anything', async (factor) => {
    const attempt = run({ factor });
    await expect(attempt).rejects.toBeInstanceOf(InvalidPlateLogError);
    await expect(attempt).rejects.toThrow('No se puede registrar el plato: el factor debe ser mayor a 0 y de hasta 10.');
    expect(plates.get).not.toHaveBeenCalled();
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it.each([0, -5, Number.NaN, 10001])('rejects explicit grams %p naming the food and writes nothing', async (grams) => {
    const attempt = run({ grams: { f2: grams } });
    await expect(attempt).rejects.toThrow('No se puede registrar el plato: los gramos de «Alimento f2» deben ser mayores a 0 y de hasta 10000.');
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it('rejects explicit grams for a food that is not in the plate', async () => {
    await expect(run({ grams: { zzz: 10 } })).rejects.toThrow('No se puede registrar el plato: ese alimento no está en el plato.');
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it('rejects a scaled portion over the meal limit and writes nothing', async () => {
    plates.get.mockResolvedValue({ ...plate, items: [{ foodId: 'f1', grams: 5000 }, { foodId: 'f2', grams: 100 }] });
    await expect(run({ factor: 3 })).rejects.toBeInstanceOf(InvalidMealEntryInputError);
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it('rejects an invalid day or moment and writes nothing', async () => {
    await expect(run({ day: 'ayer' })).rejects.toBeInstanceOf(InvalidMealEntryInputError);
    expect(meals.saveAll).not.toHaveBeenCalled();
  });

  it('does not touch the stored plate', async () => {
    await run({ factor: 2 });
    expect(plates.save).not.toHaveBeenCalled();
  });
});
