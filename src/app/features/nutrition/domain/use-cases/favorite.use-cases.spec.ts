import { TestBed } from '@angular/core/testing';
import type { Food } from '../food.entity';
import { FoodNotFoundError, FoodRepository } from '../food.repository';
import { SavedPlateNotFoundError } from '../plate-errors';
import type { SavedPlate } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';
import { SaveFoodUseCase } from './save-food.use-case';
import { SaveSavedPlateUseCase } from './save-saved-plate.use-case';
import { SetFoodFavoriteUseCase } from './set-food-favorite.use-case';
import { SetSavedPlateFavoriteUseCase } from './set-saved-plate-favorite.use-case';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'new-id' }));

const NOW = 1793813400000;
const food = (change: Partial<Food> = {}): Food => ({
  id: 'f1', name: 'Arroz', nameKey: 'arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 5, ...change,
});
const plate = (change: Partial<SavedPlate> = {}): SavedPlate => ({
  id: 'p1', name: 'Fideos', nameKey: 'fideos', items: [{ foodId: 'f1', grams: 150 }], updatedAt: 5, ...change,
});
const foodForm = { id: 'f1', name: 'Arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3 };
const plateForm = { id: 'p1', name: 'Fideos', items: [{ foodId: 'f1', grams: 150 }] };

describe('favorite use cases', () => {
  const foods = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), findByGtin: jest.fn(), setFavorite: jest.fn() };
  const plates = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), setFavorite: jest.fn() };

  beforeEach(() => {
    for (const fn of [...Object.values(foods), ...Object.values(plates)]) fn.mockReset().mockResolvedValue(null);
    foods.save.mockImplementation(async (written: Food) => written);
    plates.save.mockImplementation(async (written: SavedPlate) => written);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [
        SaveFoodUseCase, SaveSavedPlateUseCase, SetFoodFavoriteUseCase, SetSavedPlateFavoriteUseCase,
        { provide: FoodRepository, useValue: foods },
        { provide: SavedPlateRepository, useValue: plates },
      ],
    });
  });

  describe('saving leaves the flag to the repository unless the request names it', () => {
    it('does not send the flag of a stored favorite food when the form omits it', async () => {
      foods.get.mockResolvedValue(food({ favorite: true }));
      foods.save.mockImplementation(async (written: Food) => ({ ...written, favorite: true }));
      const saved = await TestBed.inject(SaveFoodUseCase).execute(foodForm);
      expect(foods.save).toHaveBeenCalledWith(expect.not.objectContaining({ favorite: expect.anything() }));
      expect(saved.favorite).toBe(true);
    });

    it('sets and clears the flag when the request names it', async () => {
      foods.get.mockResolvedValue(food({ favorite: true }));
      expect((await TestBed.inject(SaveFoodUseCase).execute({ ...foodForm, favorite: false })).favorite).toBe(false);
      foods.get.mockResolvedValue(food());
      expect((await TestBed.inject(SaveFoodUseCase).execute({ ...foodForm, favorite: true })).favorite).toBe(true);
    });

    it('does not send the flag of a stored favorite plate when the form omits it, nor read it', async () => {
      plates.get.mockResolvedValue(plate({ favorite: true }));
      plates.save.mockImplementation(async (written: SavedPlate) => ({ ...written, favorite: true }));
      const saved = await TestBed.inject(SaveSavedPlateUseCase).execute(plateForm);
      expect(plates.save).toHaveBeenCalledWith(expect.not.objectContaining({ favorite: expect.anything() }));
      expect(saved.favorite).toBe(true);
      expect(plates.get).not.toHaveBeenCalled();
    });

    it('sets and clears the flag of a plate when the request names it', async () => {
      plates.get.mockResolvedValue(plate({ favorite: true }));
      expect((await TestBed.inject(SaveSavedPlateUseCase).execute({ ...plateForm, favorite: false })).favorite).toBe(false);
      plates.get.mockResolvedValue(plate());
      expect((await TestBed.inject(SaveSavedPlateUseCase).execute({ ...plateForm, favorite: true })).favorite).toBe(true);
    });

    it('a new plate does not look for a stored one', async () => {
      await TestBed.inject(SaveSavedPlateUseCase).execute({ name: 'Nuevo', items: plateForm.items });
      expect(plates.get).not.toHaveBeenCalled();
    });
  });

  describe('SetFoodFavoriteUseCase', () => {
    it('asks the repository to set only the flag', async () => {
      foods.setFavorite.mockResolvedValue(true);
      await TestBed.inject(SetFoodFavoriteUseCase).execute('f1', true);
      expect(foods.setFavorite).toHaveBeenCalledWith('f1', true);
      expect(foods.save).not.toHaveBeenCalled();
    });

    it('refuses a food that does not exist', async () => {
      foods.setFavorite.mockResolvedValue(false);
      const run = TestBed.inject(SetFoodFavoriteUseCase).execute('nope', true);
      await expect(run).rejects.toThrow(new FoodNotFoundError());
      await expect(run).rejects.toThrow('No existe ese alimento.');
    });
  });

  describe('SetSavedPlateFavoriteUseCase', () => {
    it('asks the repository to set only the flag', async () => {
      plates.setFavorite.mockResolvedValue(true);
      await TestBed.inject(SetSavedPlateFavoriteUseCase).execute('p1', false);
      expect(plates.setFavorite).toHaveBeenCalledWith('p1', false);
      expect(plates.save).not.toHaveBeenCalled();
    });

    it('refuses a plate that does not exist', async () => {
      plates.setFavorite.mockResolvedValue(false);
      const run = TestBed.inject(SetSavedPlateFavoriteUseCase).execute('nope', true);
      await expect(run).rejects.toThrow(new SavedPlateNotFoundError());
      await expect(run).rejects.toThrow('No existe ese plato.');
    });
  });
});
