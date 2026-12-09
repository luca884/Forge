import type { MealEntry } from '../../domain/meal-entry.entity';
import { formatConsumed, formatConsumedHeading, formatGlasses, formatItemCount, formatKcalOf, formatMealDay, formatMealRow, formatMl } from './nutrition-day-format';

const rice: MealEntry = {
  id: 'arroz', day: '2024-11-28', meal: 'lunch', foodId: null, foodName: 'Arroz blanco cocido',
  grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 1,
};

it.each([
  ['2024-11-30', 'Hoy'],
  ['2024-11-29', 'Ayer'],
  ['2024-11-28', 'jue 28 nov'],
])('formats the local day %s as %s', (day, label) => {
  expect(formatMealDay(day, '2024-11-30')).toBe(label);
});

it('uses local days across a year boundary', () => {
  expect(formatMealDay('2024-12-31', '2025-01-01')).toBe('Ayer');
});

it('formats consumed energy and macros with grouped thousands and a decimal comma', () => {
  expect(formatConsumed({ kcal: 1250, protein: 80, carbs: 120, fat: 40 })).toBe('1.250 kcal · P 80 g · C 120 g · G 40 g');
  expect(formatConsumed({ kcal: 1250.5, protein: 80.6, carbs: 120.7, fat: 40.8 })).toBe('1.250,5 kcal · P 80,6 g · C 120,7 g · G 40,8 g');
});

it('shows the recorded grams and the energy for that portion', () => {
  expect(formatMealRow(rice)).toBe('Arroz blanco cocido · 150 g · 195 kcal');
  expect(formatMealRow({ ...rice, grams: 150.25 })).toBe('Arroz blanco cocido · 150,25 g · 195,3 kcal');
});

it.each([
  ['2024-11-30', 'Consumido hoy'],
  ['2024-11-29', 'Consumido ayer'],
  ['2024-11-28', 'Consumido el jue 28 nov'],
])('names the consumed section of %s as %s', (day, heading) => {
  expect(formatConsumedHeading(day, '2024-11-30')).toBe(heading);
});

it('formats water, item counts and subtotals', () => {
  expect([formatGlasses(0, 250), formatGlasses(250, 250), formatGlasses(750, 250)]).toEqual(['0 vasos', '1 vaso', '3 vasos']);
  expect([formatMl(750), formatMl(1250)]).toEqual(['750 ml', '1.250 ml']);
  expect([formatItemCount(0), formatItemCount(1), formatItemCount(3)]).toEqual(['Sin comidas', '1 ítem', '3 ítems']);
  expect(formatKcalOf({ kcal: 1250.5, protein: 0, carbs: 0, fat: 0 })).toBe('1.250,5 kcal');
});
