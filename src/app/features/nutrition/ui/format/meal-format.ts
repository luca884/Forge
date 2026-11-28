import { nutrientsOf, type Meal, type MealEntry } from '../../domain/meal-entry.entity';
import { formatDecimal } from './food-format';

export const MEAL_LABELS: Readonly<Record<Meal, string>> = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  teaTime: 'Merienda',
  dinner: 'Cena',
  snack: 'Snack',
};

export function defaultMeal(hour: number): Meal {
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'teaTime';
  if (hour < 23) return 'dinner';
  return 'snack';
}

export function formatMealPreview(entry: MealEntry): string {
  const { kcal, protein, carbs, fat } = nutrientsOf(entry);
  return `Aporta: ${formatDecimal(kcal)} kcal · P ${formatDecimal(protein)} g · C ${formatDecimal(carbs)} g · G ${formatDecimal(fat)} g`;
}
