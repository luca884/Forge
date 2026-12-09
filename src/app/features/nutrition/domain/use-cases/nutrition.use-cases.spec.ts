import { TestBed } from '@angular/core/testing';
import { DuplicateFoodBarcodeError, DuplicateFoodError, InvalidFoodInputError, type Food } from '../food.entity';
import { FoodRepository } from '../food.repository';
import { InvalidMealEntryInputError, type MealEntry } from '../meal-entry.entity';
import { MealEntryNotFoundError, MealEntryRepository } from '../meal-entry.repository';
import { DeleteFoodUseCase } from './delete-food.use-case';
import { DeleteMealEntryUseCase } from './delete-meal-entry.use-case';
import { ListFoodsUseCase } from './list-foods.use-case';
import { ListMealEntriesUseCase } from './list-meal-entries.use-case';
import { LogMealUseCase } from './log-meal.use-case';
import { SaveFoodUseCase, type SaveFoodInput } from './save-food.use-case';
import { UpdateMealEntryUseCase } from './update-meal-entry.use-case';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'new-id' }));

const NOW = 1793813400000;
const food = (change: Partial<Food> = {}): Food => ({
  id: 'f1',
  name: 'Arroz blanco cocido',
  nameKey: 'arroz blanco cocido',
  kcalPer100g: 130,
  proteinPer100g: 2.7,
  carbsPer100g: 28,
  fatPer100g: 0.3,
  updatedAt: 5,
  ...change,
});
const foodInput = (change: Partial<SaveFoodInput> = {}): SaveFoodInput => ({
  name: 'Pollo',
  kcalPer100g: 165,
  proteinPer100g: 31,
  carbsPer100g: 0,
  fatPer100g: 3.6,
  ...change,
});
const meal = (change: Partial<MealEntry> = {}): MealEntry => ({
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

describe('nutrition use cases', () => {
  const foods = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), findByGtin: jest.fn(), list: jest.fn(), delete: jest.fn() };
  const meals = { save: jest.fn(), get: jest.fn(), delete: jest.fn(), listRange: jest.fn() };

  beforeEach(() => {
    for (const fn of [...Object.values(foods), ...Object.values(meals)]) fn.mockReset().mockResolvedValue(undefined);
    foods.save.mockImplementation(async (written) => written);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    foods.findByNameKey.mockResolvedValue(null);
    foods.findByGtin.mockResolvedValue(null);
    foods.get.mockResolvedValue(null);
    meals.get.mockResolvedValue(null);
    TestBed.configureTestingModule({
      providers: [
        SaveFoodUseCase,
        ListFoodsUseCase,
        DeleteFoodUseCase,
        LogMealUseCase,
        UpdateMealEntryUseCase,
        DeleteMealEntryUseCase,
        ListMealEntriesUseCase,
        { provide: FoodRepository, useValue: foods },
        { provide: MealEntryRepository, useValue: meals },
      ],
    });
  });

  describe('SaveFoodUseCase', () => {
    it('creates a food with a new id and the current time', async () => {
      const saved = await TestBed.inject(SaveFoodUseCase).execute(foodInput());
      expect(saved).toEqual({
        id: 'new-id', name: 'Pollo', nameKey: 'pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, updatedAt: NOW,
      });
      expect(foods.save).toHaveBeenCalledWith(saved);
    });

    it('updates an existing food keeping its id', async () => {
      foods.findByNameKey.mockResolvedValue(food({ id: 'f1' }));
      const saved = await TestBed.inject(SaveFoodUseCase).execute(foodInput({ id: 'f1', name: 'ARROZ blanco cocido', kcalPer100g: 131 }));
      expect(saved.id).toBe('f1');
      expect(saved.kcalPer100g).toBe(131);
      expect(foods.save).toHaveBeenCalledTimes(1);
    });

    it('rejects a name that another food already has, ignoring case and accents, and saves nothing', async () => {
      foods.findByNameKey.mockResolvedValue(food({ id: 'other' }));
      const run = TestBed.inject(SaveFoodUseCase).execute(foodInput({ name: 'Ñoquis' }));
      await expect(run).rejects.toThrow(DuplicateFoodError);
      await expect(run).rejects.toThrow('Ya tenés un alimento con ese nombre.');
      expect(foods.findByNameKey).toHaveBeenCalledWith('noquis');
      expect(foods.save).not.toHaveBeenCalled();
    });

    it('rejects a duplicate when creating even if the id matches nothing', async () => {
      foods.findByNameKey.mockResolvedValue(food());
      await expect(TestBed.inject(SaveFoodUseCase).execute(foodInput({ name: 'arroz blanco cocido' }))).rejects.toThrow(DuplicateFoodError);
    });

    it('rejects an invalid food without saving', async () => {
      await expect(TestBed.inject(SaveFoodUseCase).execute(foodInput({ kcalPer100g: -1 }))).rejects.toThrow(InvalidFoodInputError);
      expect(foods.save).not.toHaveBeenCalled();
    });

    it('stores the barcode and the package serving with the food', async () => {
      const saved = await TestBed.inject(SaveFoodUseCase).execute(
        foodInput({ gtin: ' 4006 3813 33931 ', servingGrams: 30, servingLabel: ' 2 galletitas ' }),
      );
      expect(saved).toEqual({
        id: 'new-id', name: 'Pollo', nameKey: 'pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6,
        gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas', updatedAt: NOW,
      });
      expect(foods.findByGtin).toHaveBeenCalledWith('4006381333931');
      expect(foods.save).toHaveBeenCalledWith(saved);
    });

    it('rejects a barcode that another food already has and saves nothing', async () => {
      foods.findByGtin.mockResolvedValue(food({ id: 'other', gtin: '4006381333931' }));
      const run = TestBed.inject(SaveFoodUseCase).execute(foodInput({ gtin: '4006381333931' }));
      await expect(run).rejects.toThrow(DuplicateFoodBarcodeError);
      await expect(run).rejects.toThrow('Ya tenés un alimento con ese código de barras.');
      expect(foods.save).not.toHaveBeenCalled();
    });

    it('rewrites a food keeping its own barcode', async () => {
      foods.findByNameKey.mockResolvedValue(food({ id: 'f1' }));
      foods.findByGtin.mockResolvedValue(food({ id: 'f1' }));
      const saved = await TestBed.inject(SaveFoodUseCase).execute(foodInput({ id: 'f1', gtin: '4006381333931' }));
      expect(saved.id).toBe('f1');
      expect(saved.gtin).toBe('4006381333931');
      expect(foods.save).toHaveBeenCalledTimes(1);
    });

    it('keeps the package data of the stored food when the change does not mention it', async () => {
      foods.get.mockResolvedValue(food({ id: 'f1', gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' }));
      const saved = await TestBed.inject(SaveFoodUseCase).execute(foodInput({ id: 'f1', name: 'Arroz blanco cocido', kcalPer100g: 131 }));

      expect(saved).toEqual({
        id: 'f1',
        name: 'Arroz blanco cocido',
        nameKey: 'arroz blanco cocido',
        kcalPer100g: 131,
        proteinPer100g: 31,
        carbsPer100g: 0,
        fatPer100g: 3.6,
        gtin: '4006381333931',
        servingGrams: 30,
        servingLabel: '2 galletitas',
        updatedAt: NOW,
      });
      expect(foods.get).toHaveBeenCalledWith('f1');
      expect(foods.save).toHaveBeenCalledWith(saved);
    });

    it('removes the package data when the change says so explicitly', async () => {
      foods.get.mockResolvedValue(food({ id: 'f1', gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' }));
      const saved = await TestBed.inject(SaveFoodUseCase).execute(
        foodInput({ id: 'f1', gtin: undefined, servingGrams: undefined, servingLabel: undefined }),
      );

      expect(Object.keys(saved)).toEqual(['id', 'name', 'nameKey', 'kcalPer100g', 'proteinPer100g', 'carbsPer100g', 'fatPer100g', 'updatedAt']);
      expect(foods.findByGtin).not.toHaveBeenCalled();
    });

    it('does not look up a barcode when the food has none', async () => {
      await TestBed.inject(SaveFoodUseCase).execute(foodInput());
      expect(foods.findByGtin).not.toHaveBeenCalled();
    });
  });

  describe('ListFoodsUseCase and DeleteFoodUseCase', () => {
    it('lists the catalog and deletes by id', async () => {
      foods.list.mockResolvedValue([food()]);
      expect(await TestBed.inject(ListFoodsUseCase).execute()).toEqual([food()]);
      await TestBed.inject(DeleteFoodUseCase).execute('f1');
      expect(foods.delete).toHaveBeenCalledWith('f1');
    });
  });

  describe('LogMealUseCase', () => {
    it('stores a copy of the food values for the grams eaten', async () => {
      const saved = await TestBed.inject(LogMealUseCase).execute({ food: food(), day: '2026-11-28', meal: 'lunch', grams: 50 });
      expect(saved).toEqual(meal({ id: 'new-id', updatedAt: NOW }));
      expect(meals.save).toHaveBeenCalledWith(saved);
    });

    it('rejects invalid grams without saving', async () => {
      const run = TestBed.inject(LogMealUseCase).execute({ food: food(), day: '2026-11-28', meal: 'lunch', grams: 0 });
      await expect(run).rejects.toThrow(InvalidMealEntryInputError);
      expect(meals.save).not.toHaveBeenCalled();
    });
  });

  describe('UpdateMealEntryUseCase', () => {
    it('changes grams, day and moment but keeps the food values of the entry', async () => {
      meals.get.mockResolvedValue(meal({ kcalPer100g: 999 / 10 }));
      const saved = await TestBed.inject(UpdateMealEntryUseCase).execute('m1', { day: '2026-11-27', meal: 'dinner', grams: 80 });
      expect(saved).toEqual(meal({ kcalPer100g: 99.9, day: '2026-11-27', meal: 'dinner', grams: 80, updatedAt: NOW }));
      expect(meals.save).toHaveBeenCalledWith(saved);
    });

    it('keeps the plate group of the entry when it is edited', async () => {
      const plate = { groupId: 'g1', name: 'Fideos con pollo' };
      meals.get.mockResolvedValue(meal({ plate }));
      const saved = await TestBed.inject(UpdateMealEntryUseCase).execute('m1', { day: '2026-11-27', meal: 'dinner', grams: 80 });
      expect(saved).toEqual(meal({ plate, day: '2026-11-27', meal: 'dinner', grams: 80, updatedAt: NOW }));
      expect(meals.save).toHaveBeenCalledWith(saved);
    });

    it('leaves an entry without a plate group without one', async () => {
      meals.get.mockResolvedValue(meal());
      const saved = await TestBed.inject(UpdateMealEntryUseCase).execute('m1', { day: '2026-11-28', meal: 'lunch', grams: 60 });
      expect('plate' in saved).toBe(false);
    });

    it('fails when the entry does not exist and saves nothing', async () => {
      meals.get.mockResolvedValue(null);
      const run = TestBed.inject(UpdateMealEntryUseCase).execute('nope', { day: '2026-11-27', meal: 'dinner', grams: 80 });
      await expect(run).rejects.toThrow(MealEntryNotFoundError);
      expect(meals.save).not.toHaveBeenCalled();
    });

    it('rejects invalid grams and leaves the stored entry alone', async () => {
      meals.get.mockResolvedValue(meal());
      const run = TestBed.inject(UpdateMealEntryUseCase).execute('m1', { day: '2026-11-27', meal: 'dinner', grams: -5 });
      await expect(run).rejects.toThrow(InvalidMealEntryInputError);
      expect(meals.save).not.toHaveBeenCalled();
    });
  });

  describe('ListMealEntriesUseCase and DeleteMealEntryUseCase', () => {
    it('lists a range of days and deletes by id', async () => {
      meals.listRange.mockResolvedValue([meal()]);
      expect(await TestBed.inject(ListMealEntriesUseCase).execute('2026-11-28', '2026-11-28')).toEqual([meal()]);
      expect(meals.listRange).toHaveBeenCalledWith('2026-11-28', '2026-11-28');
      await TestBed.inject(DeleteMealEntryUseCase).execute('m1');
      expect(meals.delete).toHaveBeenCalledWith('m1');
    });
  });
});
