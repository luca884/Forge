import type { Food } from '../../domain/food.entity';

type Nutrients = Pick<Food, 'kcalPer100g' | 'proteinPer100g' | 'carbsPer100g' | 'fatPer100g'>;

/** El dominio rechaza NaN: un campo vacío no equivale a cero. */
export function parseDecimal(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? NaN : Number(trimmed.replace(',', '.'));
}

export function formatDecimal(value: number): string {
  return String(value).replace('.', ',');
}

export function formatFoodNutrients(food: Nutrients): string {
  return `${formatDecimal(food.kcalPer100g)} kcal · P ${formatDecimal(food.proteinPer100g)} g · C ${formatDecimal(food.carbsPer100g)} g · G ${formatDecimal(food.fatPer100g)} g cada 100 g`;
}
