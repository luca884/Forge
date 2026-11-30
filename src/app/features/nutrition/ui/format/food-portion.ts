import { formatDecimal } from './food-format';

/**
 * Las dos formas de decir cuánto se come: las porciones que declara el envase o los gramos que se
 * miden con la balanza. Solo cambia la UI: la comida se sigue guardando en gramos.
 */
export const PORTION_BASIS = {
  PORTIONS: 'portions',
  GRAMS: 'grams',
} as const;

export type PortionBasis = (typeof PORTION_BASIS)[keyof typeof PORTION_BASIS];

/**
 * Las dos formas de decir los valores del alimento: cada 100 g (lo canónico y lo que usan
 * `nutrientsOf` y las comidas guardadas) o por porción (lo que imprime el envase).
 */
export const NUTRIENT_BASIS = {
  PER_100G: 'per100g',
  PER_SERVING: 'perServing',
} as const;

export type NutrientBasis = (typeof NUTRIENT_BASIS)[keyof typeof NUTRIENT_BASIS];

/** Los cuatro valores del alimento, en el orden en que se muestran. */
export interface NutrientAmounts {
  readonly kcal: number;
  readonly protein: number;
  readonly carbs: number;
  readonly fat: number;
}

/** La porción que declara el envase, ya en gramos. */
export interface FoodServing {
  readonly grams: number;
  readonly label?: string;
}

/** Los mismos decimales que `nutrientsOf`: la forma canónica del alimento se guarda así. */
function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Lo que se muestra de una porción: dos decimales alcanzan y no mueven el valor canónico. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Las porciones al volver desde gramos: tres decimales para no perder una fracción chica (0,25). */
function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Gramos que se registran con esas porciones: una fracción escrita "0,5" no queda en 0,4999. */
export function gramsOfPortions(portions: number, servingGrams: number): number {
  return round1(portions * servingGrams);
}

/**
 * Al revés, para cambiar de base sin reinterpretar el número que se ve en pantalla. Tres decimales
 * porque una fracción como 0,25 de 30 g son 7,5 g y con un decimal se volvería 0,3 (9 g).
 */
export function portionsOfGrams(grams: number, servingGrams: number): number {
  return round3(grams / servingGrams);
}

/** El envase dice los valores por porción: se guardan cada 100 g, que es la forma canónica. */
export function per100gFromServing(perServing: NutrientAmounts, servingGrams: number): NutrientAmounts {
  const factor = 100 / servingGrams;
  return {
    kcal: round1(perServing.kcal * factor),
    protein: round1(perServing.protein * factor),
    carbs: round1(perServing.carbs * factor),
    fat: round1(perServing.fat * factor),
  };
}

/**
 * Lo que aporta una porción según los valores guardados. Dos decimales para que ir y volver de base
 * no mueva el alimento: `per100gFromServing` vuelve al mismo decimal canónico.
 */
export function perServingFrom100g(per100g: NutrientAmounts, servingGrams: number): NutrientAmounts {
  const factor = servingGrams / 100;
  return {
    kcal: round2(per100g.kcal * factor),
    protein: round2(per100g.protein * factor),
    carbs: round2(per100g.carbs * factor),
    fat: round2(per100g.fat * factor),
  };
}

/** Lo que declara el envase, o `null` cuando no declara una porción en gramos. */
export function servingOf(food: { readonly servingGrams?: number; readonly servingLabel?: string }): FoodServing | null {
  const grams = food.servingGrams;
  if (grams === undefined || !Number.isFinite(grams) || grams <= 0) return null;
  const label = food.servingLabel?.trim();
  return { grams, ...(label === undefined || label === '' ? {} : { label }) };
}

/** "2 galletitas · 30 g" o, sin medida casera, "30 g". */
export function formatServing(serving: FoodServing): string {
  const grams = `${formatDecimal(serving.grams)} g`;
  return serving.label === undefined ? grams : `${serving.label} · ${grams}`;
}
