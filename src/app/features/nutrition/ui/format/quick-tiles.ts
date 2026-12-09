import type { Food } from '../../domain/food.entity';
import { nutrientsOf, type MealEntry } from '../../domain/meal-entry.entity';
import { plateTotals } from '../../domain/plate-totals';
import { frequentItems, FREQUENT_DEFAULT_LIMIT, type FrequentItem } from '../../domain/quick/frequent-items';
import { savedPlateNameKey, type SavedPlate } from '../../domain/saved-plate.entity';
import { DEFAULT_QUICK_ADD_GRAMS } from '../../domain/use-cases/quick-add-food.use-case';
import { formatQuantity } from './nutrition-day-format';

/** Una tarjeta de Agregar rápido: un alimento (con los gramos que se van a sumar) o un plato. */
export interface QuickTile {
  readonly kind: 'food' | 'plate';
  readonly id: string;
  readonly name: string;
  readonly meta: string;
  readonly favorite: boolean;
  /** Gramos que se suman; los platos se suman tal cual están guardados. */
  readonly grams: number | null;
}

export interface QuickTiles {
  readonly frequent: readonly QuickTile[];
  readonly favorites: readonly QuickTile[];
}

type QuickEntries = readonly Pick<MealEntry, 'day' | 'foodId' | 'foodName' | 'grams' | 'updatedAt' | 'plate'>[];

/** Frecuentes (los más registrados en 4 semanas) y Favoritos (alimentos y platos con estrella). */
export function quickTiles(foods: readonly Food[], plates: readonly SavedPlate[], entries: QuickEntries, today: string): QuickTiles {
  const used = frequentItems(entries, today, { limit: Number.MAX_SAFE_INTEGER });
  const lastGrams = new Map(used.flatMap((item) => (item.kind === 'food' && item.grams !== null ? [[item.key, item.grams] as const] : [])));
  const foodTile = (food: Food): QuickTile => {
    const grams = lastGrams.get(food.id) ?? food.servingGrams ?? DEFAULT_QUICK_ADD_GRAMS;
    const kcal = nutrientsOf({ ...food, grams }).kcal;
    return { kind: 'food', id: food.id, name: food.name, meta: `${formatQuantity(grams)} g · ${formatQuantity(kcal)} kcal`, favorite: food.favorite === true, grams };
  };
  const plateTile = (plate: SavedPlate): QuickTile => ({
    kind: 'plate', id: plate.id, name: plate.name, favorite: plate.favorite === true, grams: null,
    meta: `Plato · ${formatQuantity(plateTotals(plate, foods).totals.kcal)} kcal`,
  });
  const foodById = new Map(foods.map((food) => [food.id, food]));
  const plateByKey = new Map(plates.map((plate) => [plate.nameKey, plate]));
  const tileOf = (item: FrequentItem): QuickTile[] => {
    const food = item.kind === 'food' ? foodById.get(item.key) : undefined;
    const plate = item.kind === 'plate' ? plateByKey.get(savedPlateNameKey(item.key)) : undefined;
    return food !== undefined ? [foodTile(food)] : plate !== undefined ? [plateTile(plate)] : [];
  };
  return {
    frequent: used.flatMap(tileOf).slice(0, FREQUENT_DEFAULT_LIMIT),
    favorites: [
      ...foods.filter((food) => food.favorite === true).map(foodTile),
      ...plates.filter((plate) => plate.favorite === true).map(plateTile),
    ],
  };
}
