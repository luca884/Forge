import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import { DexieMealEntryRepository } from '../../data/dexie-meal-entry.repository';
import { DexieSavedPlateRepository } from '../../data/dexie-saved-plate.repository';
import { DexieWaterEntryRepository } from '../../data/dexie-water-entry.repository';
import { FoodNotFoundError, FoodRepository } from '../food.repository';
import type { Food } from '../food.entity';
import type { MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import { PlateFoodMissingError, SavedPlateNotFoundError } from '../plate-errors';
import { SavedPlateRepository } from '../saved-plate.repository';
import { WaterEntryRepository } from '../water-entry.repository';
import { AddWaterEntryUseCase } from './add-water-entry.use-case';
import { LogMealUseCase } from './log-meal.use-case';
import { LogPlateUseCase } from './log-plate.use-case';
import { QuickAddFoodUseCase } from './quick-add-food.use-case';
import { QuickAddPlateUseCase } from './quick-add-plate.use-case';
import { QuickAddWaterUseCase } from './quick-add-water.use-case';

let counter = 0;
jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => `id-${++counter}` }));

const DAY = '2026-11-28';
const food = (id: string, change: Partial<Food> = {}): Food => ({
  id, name: `Alimento ${id}`, nameKey: `alimento ${id}`, kcalPer100g: 350, proteinPer100g: 12, carbsPer100g: 70, fatPer100g: 1.5, updatedAt: 5, ...change,
});
const entry = (id: string, foodId: string, day: string, grams: number, updatedAt: number): MealEntry => ({
  id, day, meal: 'lunch', foodId, foodName: `Alimento ${foodId}`, grams, kcalPer100g: 350, proteinPer100g: 12, carbsPer100g: 70, fatPer100g: 1.5, updatedAt,
});

describe('quick add use cases', () => {
  let db: ForgeDatabaseService;

  beforeEach(async () => {
    counter = 0;
    jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 10, 28, 12).getTime());
    TestBed.configureTestingModule({
      providers: [
        ForgeDatabaseService, LogMealUseCase, LogPlateUseCase, AddWaterEntryUseCase, QuickAddFoodUseCase, QuickAddPlateUseCase, QuickAddWaterUseCase,
        { provide: FoodRepository, useClass: DexieFoodRepository },
        { provide: SavedPlateRepository, useClass: DexieSavedPlateRepository },
        { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
        { provide: WaterEntryRepository, useClass: DexieWaterEntryRepository },
      ],
    });
    db = TestBed.inject(ForgeDatabaseService);
    await db.open();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    db.close();
    await db.delete();
  });

  describe('QuickAddFoodUseCase', () => {
    const run = (foodId = 'f1') => TestBed.inject(QuickAddFoodUseCase).execute({ foodId, day: DAY, meal: 'dinner' });

    it('adds the grams of the most recent entry of that food and returns its id', async () => {
      await TestBed.inject(FoodRepository).save(food('f1', { servingGrams: 30 }));
      await db.mealEntries.bulkPut([
        entry('old', 'f1', '2026-11-20', 80, 1),
        entry('early', 'f1', '2026-11-25', 150, 1),
        entry('late', 'f1', '2026-11-25', 120, 2),
        entry('other', 'f2', '2026-11-27', 999, 3),
      ]);
      const result = await run();
      expect(result).toEqual({ kind: 'meals', entryIds: ['id-1'] });
      expect(await db.mealEntries.get('id-1')).toEqual({ ...entry('id-1', 'f1', DAY, 120, expect.any(Number) as unknown as number), meal: 'dinner' });
      expect(await db.mealEntries.count()).toBe(5);
    });

    it('ignores entries dated after today when it looks for the last grams', async () => {
      await TestBed.inject(FoodRepository).save(food('f1', { servingGrams: 30 }));
      await db.mealEntries.bulkPut([entry('past', 'f1', '2026-11-27', 80, 1), entry('future', 'f1', '2026-12-05', 999, 2)]);
      await run();
      expect((await db.mealEntries.get('id-1'))?.grams).toBe(80);
      await db.mealEntries.clear();
      await db.mealEntries.put(entry('future', 'f1', '2026-12-05', 999, 2));
      await run();
      expect((await db.mealEntries.get('id-2'))?.grams).toBe(30);
    });

    it('does not read the history older than the window', async () => {
      await TestBed.inject(FoodRepository).save(food('f1', { servingGrams: 30 }));
      await db.mealEntries.bulkPut([entry('ancient', 'f1', '2026-08-29', 777, 1), entry('edge', 'f1', '2026-08-30', 66, 1)]);
      await run();
      expect((await db.mealEntries.get('id-1'))?.grams).toBe(66);
      await db.mealEntries.clear();
      await db.mealEntries.put(entry('ancient', 'f1', '2026-08-29', 777, 1));
      await run();
      expect((await db.mealEntries.get('id-2'))?.grams).toBe(30);
    });

    it('uses the grams it is given without reading the meal history', async () => {
      await TestBed.inject(FoodRepository).save(food('f1', { servingGrams: 30 }));
      await db.mealEntries.bulkPut([entry('last', 'f1', '2026-11-27', 80, 1)]);
      const listRange = jest.spyOn(TestBed.inject(MealEntryRepository), 'listRange');
      const result = await TestBed.inject(QuickAddFoodUseCase).execute({ foodId: 'f1', day: DAY, meal: 'dinner', grams: 45 });
      expect(result).toEqual({ kind: 'meals', entryIds: ['id-1'] });
      expect((await db.mealEntries.get('id-1'))?.grams).toBe(45);
      expect(listRange).not.toHaveBeenCalled();
    });

    it('falls back to the package serving, then to 100 g', async () => {
      await TestBed.inject(FoodRepository).save(food('f1', { servingGrams: 30, servingLabel: '2 galletitas' }));
      await TestBed.inject(FoodRepository).save(food('f2'));
      await run('f1');
      await run('f2');
      expect((await db.mealEntries.get('id-1'))?.grams).toBe(30);
      expect((await db.mealEntries.get('id-2'))?.grams).toBe(100);
    });

    it('refuses a food that does not exist and writes nothing', async () => {
      const failing = run('nope');
      await expect(failing).rejects.toThrow(new FoodNotFoundError());
      await expect(failing).rejects.toThrow('No existe ese alimento.');
      expect(await db.mealEntries.count()).toBe(0);
    });
  });

  describe('QuickAddPlateUseCase', () => {
    const plate = { id: 'p1', name: 'Fideos', nameKey: 'fideos', items: [{ foodId: 'f1', grams: 150 }, { foodId: 'f2', grams: 120 }], updatedAt: 5 };
    const run = (plateId = 'p1') => TestBed.inject(QuickAddPlateUseCase).execute({ plateId, day: DAY, meal: 'lunch' });

    it('adds every ingredient once (x1) as one group and returns their ids', async () => {
      await TestBed.inject(FoodRepository).save(food('f1'));
      await TestBed.inject(FoodRepository).save(food('f2'));
      await TestBed.inject(SavedPlateRepository).save(plate);
      const result = await run();
      expect(result.kind).toBe('meals');
      const rows = await db.mealEntries.toArray();
      expect(rows.map(({ grams }) => grams).sort()).toEqual([120, 150]);
      expect(rows.every(({ meal, day, plate: group }) => meal === 'lunch' && day === DAY && group?.name === 'Fideos')).toBe(true);
      expect(result.kind === 'meals' ? [...result.entryIds].sort() : []).toEqual(rows.map(({ id }) => id).sort());
    });

    it('refuses a plate that does not exist, or one with a missing food, and writes nothing', async () => {
      const missing = run('nope');
      await expect(missing).rejects.toThrow(new SavedPlateNotFoundError());
      await expect(missing).rejects.toThrow('No existe ese plato.');
      await TestBed.inject(FoodRepository).save(food('f1'));
      await TestBed.inject(SavedPlateRepository).save(plate);
      await expect(run()).rejects.toThrow(new PlateFoodMissingError('Fideos'));
      expect(await db.mealEntries.count()).toBe(0);
    });
  });

  describe('QuickAddWaterUseCase', () => {
    it('adds one 250 ml entry for the day and returns its id', async () => {
      const result = await TestBed.inject(QuickAddWaterUseCase).execute({ day: DAY });
      expect(result).toEqual({ kind: 'water', entryId: 'id-1' });
      expect(await db.waterEntries.toArray()).toEqual([{ id: 'id-1', day: DAY, ml: 250, createdAt: expect.any(Number) }]);
    });
  });
});
