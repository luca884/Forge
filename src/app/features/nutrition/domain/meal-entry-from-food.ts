import type { Food } from './food.entity';
import { createMealEntry, type Meal, type MealEntry } from './meal-entry.entity';
import type { PlateGroup } from './plate-group';

export interface MealEntryFromFood {
  readonly id: string;
  readonly food: Food;
  readonly day: string;
  readonly meal: Meal;
  readonly grams: number;
  readonly plate?: PlateGroup;
  readonly updatedAt: number;
}

/** El registro de una comida con una copia de los valores del alimento tal como están ahora. */
export function mealEntryFromFood({ id, food, day, meal, grams, plate, updatedAt }: MealEntryFromFood): MealEntry {
  return createMealEntry({
    id,
    day,
    meal,
    foodId: food.id,
    foodName: food.name,
    grams,
    kcalPer100g: food.kcalPer100g,
    proteinPer100g: food.proteinPer100g,
    carbsPer100g: food.carbsPer100g,
    fatPer100g: food.fatPer100g,
    ...(plate === undefined ? {} : { plate }),
    updatedAt,
  });
}
