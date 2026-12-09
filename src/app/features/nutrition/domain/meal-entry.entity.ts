import { DomainError } from '@core/shared/domain/errors/domain-error';
import { isDayId } from '@features/health/domain/health-day.entity';
import { pickPlateGroup, plateGroupValidationError, type PlateGroup } from './plate-group';

/** Momentos del día, en el orden en que se muestran. */
export const MEALS = ['breakfast', 'lunch', 'teaTime', 'dinner', 'snack'] as const;

export type Meal = (typeof MEALS)[number];

/**
 * Una comida registrada: qué alimento, cuántos gramos y cuándo. Guarda una copia de los valores
 * cada 100 g del alimento al momento de cargarla, así corregir o borrar el alimento del catálogo
 * no cambia los días pasados. `foodId` apunta al catálogo y puede ya no existir.
 *
 * `plate` solo existe en los registros cargados juntos desde un plato guardado; los demás no lo tienen.
 */
export interface MealEntry {
  readonly id: string;
  /** Día local AAAA-MM-DD. */
  readonly day: string;
  readonly meal: Meal;
  readonly foodId: string | null;
  readonly foodName: string;
  readonly grams: number;
  readonly kcalPer100g: number;
  readonly proteinPer100g: number;
  readonly carbsPer100g: number;
  readonly fatPer100g: number;
  /** El plato con el que se cargó este registro; ausente si se cargó suelto. */
  readonly plate?: PlateGroup;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

export interface Nutrients {
  readonly kcal: number;
  readonly protein: number;
  readonly carbs: number;
  readonly fat: number;
}

export const MAX_MEAL_GRAMS = 10000;

export class InvalidMealEntryInputError extends DomainError {
  constructor(reason: string) {
    super(`Comida no válida: ${reason}`, 'InvalidMealEntryInputError');
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Lo que hace falta para calcular una porción: gramos y valores cada 100 g (un registro o un alimento con gramos). */
export type Portion = Pick<MealEntry, 'grams' | 'kcalPer100g' | 'proteinPer100g' | 'carbsPer100g' | 'fatPer100g'>;

/** Lo que aporta la porción: los valores cada 100 g por los gramos, con un decimal. */
export function nutrientsOf(entry: Portion): Nutrients {
  const scale = (per100g: number) => round1((per100g * entry.grams) / 100);
  return {
    kcal: scale(entry.kcalPer100g),
    protein: scale(entry.proteinPer100g),
    carbs: scale(entry.carbsPer100g),
    fat: scale(entry.fatPer100g),
  };
}

export function totalNutrients(entries: readonly Portion[]): Nutrients {
  const parts = entries.map(nutrientsOf);
  const sum = (pick: (n: Nutrients) => number) => round1(parts.reduce((total, n) => total + pick(n), 0));
  return { kcal: sum((n) => n.kcal), protein: sum((n) => n.protein), carbs: sum((n) => n.carbs), fat: sum((n) => n.fat) };
}

export function createMealEntry(input: MealEntry): MealEntry {
  if (input.id.trim() === '') throw new InvalidMealEntryInputError('falta el id');
  if (!isDayId(input.day)) throw new InvalidMealEntryInputError('el día debe ser AAAA-MM-DD');
  if (!MEALS.includes(input.meal)) throw new InvalidMealEntryInputError('momento del día desconocido');
  if (input.foodName.trim() === '') throw new InvalidMealEntryInputError('falta el nombre del alimento');
  if (!Number.isFinite(input.grams) || input.grams <= 0 || input.grams > MAX_MEAL_GRAMS) {
    throw new InvalidMealEntryInputError(`los gramos deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}`);
  }
  const values = [input.kcalPer100g, input.proteinPer100g, input.carbsPer100g, input.fatPer100g];
  if (!values.every((value) => Number.isFinite(value) && value >= 0)) {
    throw new InvalidMealEntryInputError('los valores no pueden ser negativos ni vacíos');
  }
  if (!Number.isFinite(input.updatedAt)) throw new InvalidMealEntryInputError('la fecha de actualización no es válida');
  const plateProblem = input.plate === undefined ? null : plateGroupValidationError(input.plate);
  if (plateProblem !== null) throw new InvalidMealEntryInputError(plateProblem);
  return {
    id: input.id,
    day: input.day,
    meal: input.meal,
    foodId: input.foodId,
    foodName: input.foodName.trim(),
    grams: input.grams,
    kcalPer100g: input.kcalPer100g,
    proteinPer100g: input.proteinPer100g,
    carbsPer100g: input.carbsPer100g,
    fatPer100g: input.fatPer100g,
    ...(input.plate === undefined ? {} : { plate: pickPlateGroup({ ...input.plate, name: input.plate.name.trim() }) }),
    updatedAt: input.updatedAt,
  };
}
