import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import { FoodRepository } from '../food.repository';
import { mealEntryFromFood } from '../meal-entry-from-food';
import { MAX_MEAL_GRAMS, type Meal, type MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import { InvalidPlateLogError, PlateFoodMissingError, SavedPlateNotFoundError } from '../plate-errors';
import { SavedPlateRepository } from '../saved-plate.repository';

/** Lo más que se puede multiplicar un plato al registrarlo. */
export const MAX_PLATE_FACTOR = 10;

export interface LogPlateInput {
  readonly plateId: string;
  readonly day: string;
  readonly meal: Meal;
  /** Multiplica los gramos de todo el plato (×½, ×1,5...); sin factor, ×1. */
  readonly factor?: number;
  /** Gramos por id de alimento: reemplazan a los del plato (y al factor) en esos ingredientes. */
  readonly grams?: Readonly<Record<string, number>>;
}

/** Sin el ruido de decimales de un producto como 0,1 × 3. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function validGrams(grams: number): boolean {
  return Number.isFinite(grams) && grams > 0 && grams <= MAX_MEAL_GRAMS;
}

@Injectable()
export class LogPlateUseCase {
  private readonly plates = inject(SavedPlateRepository);
  private readonly foods = inject(FoodRepository);
  private readonly meals = inject(MealEntryRepository);

  /**
   * Registra cada ingrediente del plato como su propia comida, con la copia de los valores de su
   * alimento y un mismo grupo. Se escriben todas juntas o ninguna.
   */
  async execute({ plateId, day, meal, factor = 1, grams = {} }: LogPlateInput): Promise<MealEntry[]> {
    if (!Number.isFinite(factor) || factor <= 0 || factor > MAX_PLATE_FACTOR) {
      throw new InvalidPlateLogError(`el factor debe ser mayor a 0 y de hasta ${MAX_PLATE_FACTOR}.`);
    }
    const plate = await this.plates.get(plateId);
    if (plate === null) throw new SavedPlateNotFoundError();
    const catalog = new Map((await this.foods.list()).map((food) => [food.id, food]));
    const items = plate.items.map((item) => ({ ...item, food: catalog.get(item.foodId) }));
    if (items.some((item) => item.food === undefined)) throw new PlateFoodMissingError(plate.name.trim());
    if (Object.keys(grams).some((foodId) => !plate.items.some((item) => item.foodId === foodId))) {
      throw new InvalidPlateLogError('ese alimento no está en el plato.');
    }

    const group = { groupId: generateUUID(), name: plate.name };
    // Cada ingrediente avanza 1 ms: el día ordena por updatedAt y así respeta el orden del plato.
    let updatedAt = Date.now();
    const entries = items.flatMap(({ foodId, grams: plateGrams, food }) => {
      if (food === undefined) return [];
      const override = grams[foodId];
      if (override !== undefined && !validGrams(override)) {
        throw new InvalidPlateLogError(`los gramos de «${food.name}» deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}.`);
      }
      const amount = override ?? round2(plateGrams * factor);
      return [mealEntryFromFood({ id: generateUUID(), food, day, meal, grams: amount, plate: group, updatedAt: updatedAt++ })];
    });
    await this.meals.saveAll(entries);
    return entries;
  }
}
