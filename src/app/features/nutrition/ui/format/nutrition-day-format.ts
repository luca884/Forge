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

/** «Consumido hoy», «Consumido ayer» o «Consumido el jue 28 nov». */
export function formatConsumedHeading(day: string, today: string): string {
  const label = formatMealDay(day, today);
  return day === today || label === 'Ayer' ? `Consumido ${label.toLowerCase()}` : `Consumido el ${label}`;
}

const wholeNumber = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

/** Los vasos de 250 ml que suma el agua del día: «3 vasos». */
export function formatGlasses(ml: number, glassMl: number): string {
  const glasses = Math.round(ml / glassMl);
  return glasses === 1 ? '1 vaso' : `${glasses} vasos`;
}

export const formatMl = (ml: number): string => `${wholeNumber.format(ml)} ml`;

export const formatItemCount = (count: number): string =>
  count === 0 ? 'Sin comidas' : count === 1 ? '1 ítem' : `${count} ítems`;

export const formatKcalOf = ({ kcal }: Nutrients): string => `${quantity.format(kcal)} kcal`;
