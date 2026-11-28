import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import type { Food } from '../food.entity';
import { createMealEntry, type Meal, type MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';

export interface LogMealInput {
  readonly food: Food;
  readonly day: string;
  readonly meal: Meal;
  readonly grams: number;
}

@Injectable()
export class LogMealUseCase {
  private readonly repo = inject(MealEntryRepository);

  /** Registra una comida con una copia de los valores del alimento tal como están ahora. */
  async execute({ food, day, meal, grams }: LogMealInput): Promise<MealEntry> {
    const entry = createMealEntry({
      id: generateUUID(),
      day,
      meal,
      foodId: food.id,
      foodName: food.name,
      grams,
      kcalPer100g: food.kcalPer100g,
      proteinPer100g: food.proteinPer100g,
      carbsPer100g: food.carbsPer100g,
      fatPer100g: food.fatPer100g,
      updatedAt: Date.now(),
    });
    await this.repo.save(entry);
    return entry;
  }
}
