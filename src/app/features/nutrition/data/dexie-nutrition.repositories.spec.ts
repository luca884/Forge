import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { Food } from '../domain/food.entity';
import { FoodRepository } from '../domain/food.repository';
import type { MealEntry } from '../domain/meal-entry.entity';
import { MealEntryRepository } from '../domain/meal-entry.repository';
import { DexieFoodRepository } from './dexie-food.repository';
import { DexieMealEntryRepository } from './dexie-meal-entry.repository';

const food = (id: string, name: string, change: Partial<Food> = {}): Food => ({
  id,
  name,
  nameKey: name.toLowerCase(),
  kcalPer100g: 100,
  proteinPer100g: 10,
  carbsPer100g: 10,
  fatPer100g: 1,
  updatedAt: 5,
  ...change,
});
const meal = (id: string, day: string, change: Partial<MealEntry> = {}): MealEntry => ({
  id,
  day,
  meal: 'lunch',
  foodId: 'f1',
  foodName: 'Arroz',
  grams: 100,
  kcalPer100g: 130,
  proteinPer100g: 2.7,
  carbsPer100g: 28,
  fatPer100g: 0.3,
  updatedAt: 5,
  ...change,
});

describe('Dexie nutrition repositories', () => {
  let db: ForgeDatabaseService;
  let foods: FoodRepository;
  let meals: MealEntryRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        ForgeDatabaseService,
        { provide: FoodRepository, useClass: DexieFoodRepository },
        { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
      ],
    });
    db = TestBed.inject(ForgeDatabaseService);
    foods = TestBed.inject(FoodRepository);
    meals = TestBed.inject(MealEntryRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  describe('foods', () => {
    it('lists the catalog ordered by name key and finds by id and by name key', async () => {
      for (const [id, name] of [['f2', 'pollo'], ['f1', 'arroz'], ['f3', 'zanahoria']] as const) await foods.save(food(id, name));
      expect((await foods.list()).map((f) => f.name)).toEqual(['arroz', 'pollo', 'zanahoria']);
      expect(await foods.get('f2')).toEqual(food('f2', 'pollo'));
      expect(await foods.get('nope')).toBeNull();
      expect((await foods.findByNameKey('pollo'))?.id).toBe('f2');
      expect(await foods.findByNameKey('nada')).toBeNull();
    });

    it('replaces a food saved with the same id', async () => {
      await foods.save(food('f1', 'arroz'));
      await foods.save(food('f1', 'arroz', { kcalPer100g: 131, updatedAt: 9 }));
      expect(await db.table('foods').toArray()).toEqual([food('f1', 'arroz', { kcalPer100g: 131, updatedAt: 9 })]);
    });

    it('refuses a second food with the same name key and keeps the first', async () => {
      await foods.save(food('f1', 'arroz'));
      await expect(foods.save(food('f2', 'arroz'))).rejects.toBeTruthy();
      expect((await foods.list()).map((f) => f.id)).toEqual(['f1']);
    });

    it('deletes a food without touching the meals that used it', async () => {
      await foods.save(food('f1', 'arroz'));
      await meals.save(meal('m1', '2026-11-28'));
      await foods.delete('f1');
      expect(await foods.list()).toEqual([]);
      expect(await meals.get('m1')).toEqual(meal('m1', '2026-11-28'));
    });
  });

  describe('meal entries', () => {
    it('lists an inclusive range of days, by day and then by time saved', async () => {
      await meals.save(meal('m3', '2026-11-28', { updatedAt: 30 }));
      await meals.save(meal('m2', '2026-11-28', { updatedAt: 20 }));
      await meals.save(meal('m1', '2026-11-27', { updatedAt: 40 }));
      await meals.save(meal('m0', '2026-11-20'));
      const found = await meals.listRange('2026-11-27', '2026-11-28');
      expect(found.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
    });

    it('stores and returns the plate group of an entry, next to entries that have none', async () => {
      const grouped = meal('m1', '2026-11-28', { plate: { groupId: 'g1', name: 'Fideos con pollo' }, updatedAt: 6 });
      await meals.save(grouped);
      await meals.save(meal('m2', '2026-11-28', { updatedAt: 7 }));
      expect(await meals.get('m1')).toEqual(grouped);
      expect(await meals.get('m2')).toEqual(meal('m2', '2026-11-28', { updatedAt: 7 }));
      expect((await meals.listRange('2026-11-28', '2026-11-28')).map((m) => m.plate?.groupId)).toEqual(['g1', undefined]);
    });

    it('saves several entries in one transaction, replacing ones with the same id', async () => {
      await meals.save(meal('m1', '2026-11-28', { grams: 80 }));
      const grouped = { plate: { groupId: 'g1', name: 'Fideos con pollo' } };
      await meals.saveAll([meal('m1', '2026-11-28', grouped), meal('m2', '2026-11-28', { ...grouped, updatedAt: 6 })]);
      expect((await db.table('mealEntries').toArray()).map((m) => [m.id, m.grams, m.plate?.groupId]).sort()).toEqual([['m1', 100, 'g1'], ['m2', 100, 'g1']]);
    });

    it('saves nothing when one of the entries fails, and accepts an empty list', async () => {
      await meals.save(meal('m0', '2026-11-27'));
      const unsavable = meal('bad', '2026-11-28', { foodName: (() => 'x') as unknown as string });
      await expect(meals.saveAll([meal('m1', '2026-11-28'), unsavable, meal('m2', '2026-11-28')])).rejects.toBeTruthy();
      expect((await db.table('mealEntries').toArray()).map((m) => m.id)).toEqual(['m0']);
      await meals.saveAll([]);
      expect(await db.table('mealEntries').count()).toBe(1);
    });

    it('gets, replaces and deletes one entry', async () => {
      await meals.save(meal('m1', '2026-11-28'));
      expect(await meals.get('m1')).toEqual(meal('m1', '2026-11-28'));
      expect(await meals.get('nope')).toBeNull();
      await meals.save(meal('m1', '2026-11-27', { grams: 80 }));
      expect(await db.table('mealEntries').toArray()).toEqual([meal('m1', '2026-11-27', { grams: 80 })]);
      await meals.delete('m1');
      expect(await db.table('mealEntries').count()).toBe(0);
    });
  });
});
