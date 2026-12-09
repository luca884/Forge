import type { Food } from './food.entity';
import { totalNutrients, type Nutrients } from './meal-entry.entity';
import type { SavedPlate } from './saved-plate.entity';

export interface PlateTotals {
  readonly totals: Nutrients;
  /** Alimentos del plato que ya no están en el catálogo: no suman, y se avisan en vez de contarse como cero. */
  readonly missingFoodIds: readonly string[];
}

/** Lo que aporta el plato, con el mismo cálculo por alimento que una comida registrada. */
export function plateTotals(plate: Pick<SavedPlate, 'items'>, foods: readonly Food[]): PlateTotals {
  const byId = new Map(foods.map((food) => [food.id, food]));
  const missingFoodIds = plate.items.filter((item) => !byId.has(item.foodId)).map((item) => item.foodId);
  const portions = plate.items.flatMap(({ foodId, grams }) => {
    const food = byId.get(foodId);
    return food === undefined ? [] : [{ ...food, grams }];
  });
  return { totals: totalNutrients(portions), missingFoodIds };
}
