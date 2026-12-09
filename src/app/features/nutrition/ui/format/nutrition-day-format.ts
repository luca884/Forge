import { addDays } from '@features/health/domain/health-trend';
import { nutrientsOf, type MealEntry, type Nutrients } from '../../domain/meal-entry.entity';

const quantity = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 20 });
const shortDay = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });

export function formatMealDay(day: string, today: string): string {
  if (day === today) return 'Hoy';
  if (day === addDays(today, -1)) return 'Ayer';
  return shortDay.formatToParts(new Date(`${day}T12:00:00`))
    .filter(({ type }) => type !== 'literal')
    .map(({ value }) => value.replace('.', ''))
    .join(' ');
}

export const formatQuantity = (value: number): string => quantity.format(value);

export function formatConsumed({ kcal, protein, carbs, fat }: Nutrients): string {
  return `${quantity.format(kcal)} kcal · P ${quantity.format(protein)} g · C ${quantity.format(carbs)} g · G ${quantity.format(fat)} g`;
}

export function formatMealRow(entry: MealEntry): string {
  return `${entry.foodName} · ${quantity.format(entry.grams)} g · ${quantity.format(nutrientsOf(entry).kcal)} kcal`;
}
