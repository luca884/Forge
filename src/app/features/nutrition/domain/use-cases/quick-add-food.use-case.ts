import { Injectable, inject } from '@angular/core';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { FoodNotFoundError, FoodRepository } from '../food.repository';
import type { Meal } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import type { QuickAddResult } from '../quick/quick-add-result';
import { LogMealUseCase } from './log-meal.use-case';

/** Sin registros previos ni porción del envase, un agregado rápido son 100 g. */
export const DEFAULT_QUICK_ADD_GRAMS = 100;

/** Hasta cuántos días atrás se busca el último registro de un alimento para repetir sus gramos. */
export const QUICK_ADD_LOOKBACK_DAYS = 90;

@Injectable()
export class QuickAddFoodUseCase {
  private readonly foods = inject(FoodRepository);
  private readonly meals = inject(MealEntryRepository);
  private readonly logMeal = inject(LogMealUseCase);

  /**
   * Agrega el alimento con los `grams` que se le pasan (la pantalla ya los muestra); si no, con los
   * de su último registro de los últimos 90 días hasta hoy (los días futuros no cuentan); si no hay,
   * con la porción del envase; si no la tiene, con 100 g.
   */
  async execute({ foodId, day, meal, grams: given }: {
    readonly foodId: string;
    readonly day: string;
    readonly meal: Meal;
    readonly grams?: number;
  }): Promise<QuickAddResult> {
    const food = await this.foods.get(foodId);
    if (food === null) throw new FoodNotFoundError();
    const grams = given ?? (await this.lastGrams(foodId)) ?? food.servingGrams ?? DEFAULT_QUICK_ADD_GRAMS;
    const entry = await this.logMeal.execute({ food, day, meal, grams });
    return { kind: 'meals', entryIds: [entry.id] };
  }

  private async lastGrams(foodId: string): Promise<number | undefined> {
    const today = localDayId(new Date(Date.now()));
    // `listRange` viene ordenado por día y hora de guardado: el último de ese alimento es el más reciente.
    const entries = await this.meals.listRange(addDays(today, -QUICK_ADD_LOOKBACK_DAYS), today);
    return entries.filter((entry) => entry.foodId === foodId).at(-1)?.grams;
  }
}
