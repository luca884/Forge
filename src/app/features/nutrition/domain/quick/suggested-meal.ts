import type { Meal } from '../meal-entry.entity';

/** El momento que se sugiere según la hora local: antes de 11 Desayuno, de 15 Almuerzo, de 19 Merienda; si no, Cena. */
export function suggestedMeal(now: Date): Meal {
  const hour = now.getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'teaTime';
  return 'dinner';
}
