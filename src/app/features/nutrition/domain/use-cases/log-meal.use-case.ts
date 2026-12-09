import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import type { Food } from '../food.entity';
import { mealEntryFromFood } from '../meal-entry-from-food';
import type { Meal, MealEntry } from '../meal-entry.entity';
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
    const entry = mealEntryFromFood({ id: generateUUID(), food, day, meal, grams, updatedAt: Date.now() });
    await this.repo.save(entry);
    return entry;
  }
}
