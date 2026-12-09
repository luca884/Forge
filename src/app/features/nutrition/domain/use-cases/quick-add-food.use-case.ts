import { Injectable, inject } from '@angular/core';
import { FoodNotFoundError, FoodRepository } from '../food.repository';
import type { Meal } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import type { QuickAddResult } from '../quick/quick-add-result';
import { LogMealUseCase } from './log-meal.use-case';

/** Sin registros previos ni porción del envase, un agregado rápido son 100 g. */
export const DEFAULT_QUICK_ADD_GRAMS = 100;

@Injectable()
export class QuickAddFoodUseCase {
  private readonly foods = inject(FoodRepository);
  private readonly meals = inject(MealEntryRepository);
  private readonly logMeal = inject(LogMealUseCase);

  /**
   * Agrega el alimento con los gramos de su último registro (de cualquier día); si nunca se
   * registró, con la porción del envase; si no la tiene, con 100 g.
   */
  async execute({ foodId, day, meal }: { readonly foodId: string; readonly day: string; readonly meal: Meal }): Promise<QuickAddResult> {
    const food = await this.foods.get(foodId);
    if (food === null) throw new FoodNotFoundError();
    // `listRange` viene ordenado por día y hora de guardado: el último de ese alimento es el más reciente.
    const last = (await this.meals.listRange('0000-01-01', '9999-12-31')).filter((entry) => entry.foodId === foodId).at(-1);
    const grams = last?.grams ?? food.servingGrams ?? DEFAULT_QUICK_ADD_GRAMS;
    const entry = await this.logMeal.execute({ food, day, meal, grams });
    return { kind: 'meals', entryIds: [entry.id] };
  }
}
