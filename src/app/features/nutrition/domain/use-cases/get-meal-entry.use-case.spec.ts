import { TestBed } from '@angular/core/testing';
import type { MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import { GetMealEntryUseCase } from './get-meal-entry.use-case';

const entry: MealEntry = {
  id: 'm1', day: '2026-11-28', meal: 'lunch', foodId: 'f1', foodName: 'Arroz', grams: 50,
  kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 5,
};

describe('GetMealEntryUseCase', () => {
  it.each([['m1', entry], ['missing', null]] as const)('looks up %s by its id', async (id, result) => {
    const repository = { get: jest.fn().mockResolvedValue(result) };
    TestBed.configureTestingModule({
      providers: [GetMealEntryUseCase, { provide: MealEntryRepository, useValue: repository }],
    });

    await expect(TestBed.inject(GetMealEntryUseCase).execute(id)).resolves.toEqual(result);
    expect(repository.get).toHaveBeenCalledWith(id);
  });
});
